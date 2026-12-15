"""Portail des entreprises : accès par lien secret, expression du besoin, validation des heures.

Ce qui compte : un lien n'ouvre que les données de son entreprise, il expire et se révoque, et une demande de
l'entreprise arrive chez l'agence comme n'importe quelle mission (validée par un humain).
"""

from datetime import datetime, timedelta

import pytest

from app import heure
from app import models as m
from app.config import settings
from app.services import comptes, portail
from tests import aide
from tests.aide import hier_a


@pytest.fixture(autouse=True)
def _essais_remis_a_zero():
    comptes.reinitialiser_essais()


@pytest.fixture()
def agence(client):
    return aide.connecter_agence(client)


def _ouvrir_le_portail(client, agence, id_entreprise, **corps) -> tuple[dict, dict]:
    """Crée un lien d'accès : (en-têtes du portail, réponse de création)."""
    r = client.post(f"/entreprises-utilisatrices/{id_entreprise}/acces", json=corps, headers=agence)
    assert r.status_code == 201, r.text
    cree = r.json()
    assert "#acces=" in cree["lien"]
    return {"Authorization": f"Bearer {cree['lien'].split('#acces=')[1]}"}, cree


def _besoin(**extra):
    debut = heure.maintenant() + timedelta(days=2)
    return {
        "metier": "Boucher", "localisation": "Pau", "date_debut": debut.isoformat(),
        "date_fin": (debut + timedelta(hours=5)).isoformat(), "nombre_postes": 1, **extra,
    }


@pytest.fixture()
def lafont(client, agence):
    id_entreprise = aide.creer_entreprise(client, agence)
    entetes, cree = _ouvrir_le_portail(client, agence, id_entreprise, libelle="Chef de rayon")
    return {"id": id_entreprise, "entetes": entetes, "acces": cree}


# --- accès --------------------------------------------------------------------------------------------------------------


def test_le_lien_ouvre_le_portail_de_son_entreprise(client, lafont):
    r = client.get("/portail/moi", headers=lafont["entetes"])
    assert r.status_code == 200
    assert r.json()["nom"] == "Boucherie Lafont"
    assert r.json()["libelle_acces"] == "Chef de rayon"


def test_le_lien_n_est_pas_conserve_en_clair_et_n_est_montre_qu_a_la_creation(client, agence, lafont):
    jeton = lafont["acces"]["lien"].split("#acces=")[1]
    with client.Session() as db:
        acces = db.query(m.AccesEntreprise).one()
        assert jeton not in (acces.empreinte, acces.libelle)
    liste = client.get(f"/entreprises-utilisatrices/{lafont['id']}/acces", headers=agence).json()
    assert len(liste) == 1
    assert jeton not in str(liste)
    assert "lien" not in liste[0]


@pytest.mark.parametrize("entetes", [{}, {"Authorization": "Bearer nimportequoi"}, {"Authorization": "Basic abc"}])
def test_sans_lien_valide_le_portail_est_ferme(client, lafont, entetes):
    assert client.get("/portail/missions", headers=entetes).status_code == 401


def test_un_lien_revoque_ne_marche_plus(client, agence, lafont):
    id_acces = lafont["acces"]["id_acces"]
    r = client.post(f"/entreprises-utilisatrices/{lafont['id']}/acces/{id_acces}/revoquer", headers=agence)
    assert r.status_code == 200 and r.json()["revoque_le"] is not None
    assert client.get("/portail/moi", headers=lafont["entetes"]).status_code == 401


def test_un_lien_expire_ne_marche_plus(client, lafont):
    with client.Session() as db:
        acces = db.query(m.AccesEntreprise).one()
        acces.expire_le = heure.maintenant() - timedelta(minutes=1)
        db.commit()
    assert client.get("/portail/moi", headers=lafont["entetes"]).status_code == 401


def test_un_lien_dure_le_temps_prevu(client, lafont):
    cree = lafont["acces"]
    duree = datetime.fromisoformat(cree["expire_le"]) - datetime.fromisoformat(cree["cree_le"])
    assert abs(duree - timedelta(days=portail.VALIDITE_JOURS)) < timedelta(minutes=1)


def test_le_dernier_acces_est_note(client, agence, lafont):
    client.get("/portail/moi", headers=lafont["entetes"])
    liste = client.get(f"/entreprises-utilisatrices/{lafont['id']}/acces", headers=agence).json()
    assert liste[0]["dernier_acces"] is not None


def test_les_comptes_ne_servent_pas_de_lien_et_le_lien_ne_sert_pas_aux_routes_de_l_agence(client, agence, lafont):
    assert client.get("/portail/moi", headers=agence).status_code == 401
    assert client.get("/missions/", headers=lafont["entetes"]).status_code == 401
    assert client.get("/releves", headers=lafont["entetes"]).status_code == 401


def test_seul_un_gestionnaire_cree_ou_revoque_un_lien(client, lafont):
    lecteur = aide.connecter_agence(client, "lecteur@agence.fr", role="lecteur")
    r = client.post(f"/entreprises-utilisatrices/{lafont['id']}/acces", json={}, headers=lecteur)
    assert r.status_code == 403
    id_acces = lafont["acces"]["id_acces"]
    assert client.post(
        f"/entreprises-utilisatrices/{lafont['id']}/acces/{id_acces}/revoquer", headers=lecteur
    ).status_code == 403


def test_un_acces_se_revoque_par_son_entreprise_seulement(client, agence, lafont):
    autre = aide.creer_entreprise(client, agence, nom="Autre", email_contact="x@autre.fr")
    id_acces = lafont["acces"]["id_acces"]
    r = client.post(f"/entreprises-utilisatrices/{autre}/acces/{id_acces}/revoquer", headers=agence)
    assert r.status_code == 404
    assert client.get("/portail/moi", headers=lafont["entetes"]).status_code == 200


def test_le_lien_peut_etre_envoye_par_mail(client, agence, monkeypatch):
    envois = []

    class Faux:
        def envoyer(self, canal, adresse, objet, contenu):
            envois.append((adresse, contenu))

    monkeypatch.setattr("app.routers.entreprises.fournisseurs.fournisseur_pour", lambda canal: Faux())
    id_entreprise = aide.creer_entreprise(client, agence)
    _, cree = _ouvrir_le_portail(client, agence, id_entreprise, envoyer=True)
    assert cree["envoye"] is True
    assert envois[0][0] == "rh@lafont.fr"
    assert cree["lien"] in envois[0][1]


# --- expression du besoin -----------------------------------------------------------------------------------------------


def test_un_besoin_devient_une_mission_demandee_par_l_entreprise(client, agence, lafont):
    r = client.post("/portail/besoins", json=_besoin(precisions="Rayon boucherie, 14h-19h"), headers=lafont["entetes"])
    assert r.status_code == 201, r.text
    id_mission = r.json()["id_mission"]

    mission = client.get(f"/missions/{id_mission}", headers=agence).json()
    assert mission["origine"] == "entreprise"
    assert mission["precisions"] == "Rayon boucherie, 14h-19h"
    assert mission["statut"] == "ajoutee"
    assert mission["id_entreprise"] == lafont["id"]


def test_une_mission_de_l_agence_reste_d_origine_agence(client, agence, lafont):
    id_mission = aide.creer_mission(client, agence, lafont["id"], heure.maintenant() + timedelta(days=3))
    assert client.get(f"/missions/{id_mission}", headers=agence).json()["origine"] == "agence"


def test_l_agent_propose_des_candidats_sur_un_besoin_quand_la_proposition_auto_est_active(client, lafont, monkeypatch):
    appels = []
    monkeypatch.setattr("app.routers.portail.agent.proposer", lambda db, mission: appels.append(mission.id_mission))
    object.__setattr__(settings, "agent_proposition_auto", True)
    try:
        r = client.post("/portail/besoins", json=_besoin(), headers=lafont["entetes"])
    finally:
        object.__setattr__(settings, "agent_proposition_auto", False)
    assert appels == [r.json()["id_mission"]]


def test_sans_proposition_auto_l_agent_n_est_pas_appele(client, lafont, monkeypatch):
    appels = []
    monkeypatch.setattr("app.routers.portail.agent.proposer", lambda db, mission: appels.append(mission))
    assert client.post("/portail/besoins", json=_besoin(), headers=lafont["entetes"]).status_code == 201
    assert appels == []


@pytest.mark.parametrize(
    "corps",
    [
        {"metier": "B"},
        {"nombre_postes": 0},
        {"nombre_postes": 51},
        {"date_debut": "2020-01-01T08:00:00", "date_fin": "2020-01-01T12:00:00"},
        {"date_fin": "2020-01-01T12:00:00"},
        {"date_debut": "2099-01-01T08:00:00", "date_fin": "2099-01-01T12:00:00"},
        {"precisions": "x" * 1001},
    ],
)
def test_un_besoin_incoherent_est_refuse(client, lafont, corps):
    r = client.post("/portail/besoins", json=_besoin(**corps), headers=lafont["entetes"])
    assert r.status_code == 422


def test_le_nombre_de_demandes_en_attente_est_plafonne(client, lafont):
    for _ in range(20):
        assert client.post("/portail/besoins", json=_besoin(), headers=lafont["entetes"]).status_code == 201
    r = client.post("/portail/besoins", json=_besoin(), headers=lafont["entetes"])
    assert r.status_code == 409


def test_le_portail_ne_montre_que_les_missions_de_son_entreprise(client, agence, lafont):
    autre = aide.creer_entreprise(client, agence, nom="Autre", email_contact="x@autre.fr")
    aide.creer_mission(client, agence, autre, heure.maintenant() + timedelta(days=2), metier="Poissonnier")
    aide.creer_mission(client, agence, lafont["id"], heure.maintenant() + timedelta(days=2), metier="Boucher")
    metiers = [x["metier"] for x in client.get("/portail/missions", headers=lafont["entetes"]).json()]
    assert metiers == ["Boucher"]


def test_le_portail_montre_les_interimaires_confirmes_pas_les_propositions(client, agence, lafont):
    debut = heure.maintenant() + timedelta(days=2)
    id_mission = aide.creer_mission(client, agence, lafont["id"], debut)
    ana, _ = aide.creer_interimaire(client, agence, "Ana")
    ben, _ = aide.creer_interimaire(client, agence, "Ben")
    aide.creneau_valide(client, agence, id_mission, ana, debut, debut + timedelta(hours=5))
    client.post(
        f"/missions/{id_mission}/affectations",
        json={"id_interimaire": ben, "debut": debut.isoformat(), "fin": (debut + timedelta(hours=5)).isoformat()},
        headers=agence,
    )
    mission = client.get("/portail/missions", headers=lafont["entetes"]).json()[0]
    assert mission["interimaires"] == ["Ana Test"]


def test_une_demande_non_confirmee_peut_etre_annulee_par_l_entreprise(client, agence, lafont):
    id_mission = client.post("/portail/besoins", json=_besoin(), headers=lafont["entetes"]).json()["id_mission"]
    r = client.post(f"/portail/besoins/{id_mission}/annuler", headers=lafont["entetes"])
    assert r.status_code == 200 and r.json()["statut"] == "annulee"
    assert client.get(f"/missions/{id_mission}", headers=agence).json()["statut"] == "annulee"


def test_une_demande_confirmee_ne_s_annule_plus_depuis_le_portail(client, agence, lafont):
    besoin = client.post("/portail/besoins", json=_besoin(), headers=lafont["entetes"]).json()
    id_mission = besoin["id_mission"]
    ana, _ = aide.creer_interimaire(client, agence, "Ana")
    debut, fin = datetime.fromisoformat(besoin["date_debut"]), datetime.fromisoformat(besoin["date_fin"])
    aide.creneau_valide(client, agence, id_mission, ana, debut, fin)
    assert client.post(f"/portail/besoins/{id_mission}/annuler", headers=lafont["entetes"]).status_code == 409


def test_une_mission_de_l_agence_ou_d_une_autre_entreprise_ne_s_annule_pas_depuis_le_portail(client, agence, lafont):
    chez_agence = aide.creer_mission(client, agence, lafont["id"], heure.maintenant() + timedelta(days=2))
    autre = aide.creer_entreprise(client, agence, nom="Autre", email_contact="x@autre.fr")
    entetes_autre, _ = _ouvrir_le_portail(client, agence, autre)
    chez_autre = client.post("/portail/besoins", json=_besoin(), headers=entetes_autre).json()["id_mission"]
    assert client.post(f"/portail/besoins/{chez_agence}/annuler", headers=lafont["entetes"]).status_code == 404
    assert client.post(f"/portail/besoins/{chez_autre}/annuler", headers=lafont["entetes"]).status_code == 404


# --- validation des heures ----------------------------------------------------------------------------------------------


@pytest.fixture()
def avec_heures(client, agence, lafont):
    """Ana a saisi ses heures d'hier chez Lafont."""
    id_mission = aide.creer_mission(client, agence, lafont["id"], hier_a(8), jours=3)
    ana, email = aide.creer_interimaire(client, agence, "Ana")
    entetes_ana = aide.ouvrir_l_espace(client, agence, ana, email)
    creneau = aide.creneau_valide(client, agence, id_mission, ana, hier_a(8), hier_a(16))
    r = client.put(
        f"/moi/releves/{creneau}",
        json={"debut": hier_a(8).isoformat(), "fin": hier_a(16).isoformat(), "pause_minutes": 30},
        headers=entetes_ana,
    )
    assert r.status_code == 200, r.text
    return {"releve": r.json()["releve"]["id_releve"], "ana": entetes_ana, "creneau": creneau}


def test_l_entreprise_voit_et_valide_les_heures(client, agence, lafont, avec_heures):
    liste = client.get("/portail/releves", headers=lafont["entetes"]).json()
    assert [x["id_releve"] for x in liste] == [avec_heures["releve"]]
    assert liste[0]["interimaire"] == "Ana Test" and liste[0]["minutes"] == 450

    r = client.post(f"/portail/releves/{avec_heures['releve']}/valider", headers=lafont["entetes"])
    assert r.status_code == 200
    assert r.json()["statut"] == "valide" and r.json()["valide_par"] == "client"
    periode = {"du": hier_a(0).isoformat(), "au": heure.maintenant().isoformat()}
    export = client.get("/releves/export.csv", params=periode, headers=agence)
    assert "Ana" in export.text


def test_l_entreprise_conteste_les_heures_et_la_personne_les_ressaisit(client, lafont, avec_heures):
    r = client.post(
        f"/portail/releves/{avec_heures['releve']}/contester",
        json={"motif": "Elle est partie à 15 h"}, headers=lafont["entetes"],
    )
    assert r.status_code == 200 and r.json()["statut"] == "conteste"
    vue = client.get("/moi/releves", headers=avec_heures["ana"]).json()[0]["releve"]
    assert vue["statut"] == "conteste" and vue["motif_contestation"] == "Elle est partie à 15 h"


def test_une_contestation_sans_motif_est_refusee(client, lafont, avec_heures):
    r = client.post(
        f"/portail/releves/{avec_heures['releve']}/contester", json={"motif": "  "}, headers=lafont["entetes"]
    )
    assert r.status_code == 422


def test_des_heures_deja_validees_ne_se_revalident_pas(client, lafont, avec_heures):
    url = f"/portail/releves/{avec_heures['releve']}/valider"
    assert client.post(url, headers=lafont["entetes"]).status_code == 200
    assert client.post(url, headers=lafont["entetes"]).status_code == 409


def test_une_entreprise_ne_voit_ni_ne_valide_les_heures_d_une_autre(client, agence, avec_heures):
    autre = aide.creer_entreprise(client, agence, nom="Autre", email_contact="x@autre.fr")
    entetes_autre, _ = _ouvrir_le_portail(client, agence, autre)
    assert client.get("/portail/releves", headers=entetes_autre).json() == []
    assert client.post(f"/portail/releves/{avec_heures['releve']}/valider", headers=entetes_autre).status_code == 404
    assert client.post(
        f"/portail/releves/{avec_heures['releve']}/contester", json={"motif": "non"}, headers=entetes_autre
    ).status_code == 404


def test_le_filtre_par_statut_des_releves(client, lafont, avec_heures):
    assert len(client.get("/portail/releves?statut=saisi", headers=lafont["entetes"]).json()) == 1
    assert client.get("/portail/releves?statut=valide", headers=lafont["entetes"]).json() == []
