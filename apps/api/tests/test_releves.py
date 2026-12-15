"""Relevés d'heures : la personne saisit, l'agence (ou l'entreprise, voir test_portail) valide, la paie exporte.

Ce qui compte : un relevé validé ne bouge plus, une personne ne voit que ses créneaux, et seules les heures validées
sortent dans l'export.
"""

from datetime import timedelta

import pytest

from app import heure
from app.services import comptes
from tests import aide
from tests.aide import hier_a


@pytest.fixture(autouse=True)
def _essais_remis_a_zero():
    comptes.reinitialiser_essais()


@pytest.fixture()
def agence(client):
    return aide.connecter_agence(client)


@pytest.fixture()
def monde(client, agence):
    """Ana et Ben ont chacun un créneau validé hier de 8 h à 16 h chez la même entreprise."""
    entreprise = aide.creer_entreprise(client, agence)
    mission = aide.creer_mission(client, agence, entreprise, hier_a(8), jours=4)
    gens = {}
    for prenom in ("Ana", "Ben"):
        iid, email = aide.creer_interimaire(client, agence, prenom)
        gens[prenom] = {
            "id": iid,
            "entetes": aide.ouvrir_l_espace(client, agence, iid, email),
            "creneau": aide.creneau_valide(client, agence, mission, iid, hier_a(8), hier_a(16)),
        }
    return {"entreprise": entreprise, "mission": mission, **gens}


def _heures(debut=None, fin=None, pause=30):
    return {"debut": (debut or hier_a(8)).isoformat(), "fin": (fin or hier_a(16)).isoformat(), "pause_minutes": pause}


def _saisir(client, entetes, id_creneau, **corps):
    return client.put(f"/moi/releves/{id_creneau}", json=_heures(**corps), headers=entetes)


# --- saisie par la personne ---------------------------------------------------------------------------------------------


def test_la_personne_voit_ses_creneaux_a_saisir_et_saisit_ses_heures(client, monde):
    ana = monde["Ana"]
    liste = client.get("/moi/releves", headers=ana["entetes"]).json()
    assert [c["id_affectation"] for c in liste] == [ana["creneau"]]
    assert liste[0]["releve"] is None

    r = _saisir(client, ana["entetes"], ana["creneau"])
    assert r.status_code == 200, r.text
    releve = r.json()["releve"]
    assert releve["minutes"] == 7 * 60 + 30  # 8 h - 30 min de pause
    assert releve["statut"] == "saisi" and releve["saisi_par"] == "interimaire"


def test_les_heures_reelles_peuvent_differer_du_creneau_prevu(client, monde):
    ana = monde["Ana"]
    r = _saisir(client, ana["entetes"], ana["creneau"], debut=hier_a(7, 30), fin=hier_a(17), pause=60)
    assert r.status_code == 200 and r.json()["releve"]["minutes"] == 8 * 60 + 30


def test_on_peut_corriger_ses_heures_tant_qu_elles_ne_sont_pas_validees(client, monde):
    ana = monde["Ana"]
    _saisir(client, ana["entetes"], ana["creneau"])
    r = _saisir(client, ana["entetes"], ana["creneau"], fin=hier_a(15), pause=0)
    assert r.json()["releve"]["minutes"] == 7 * 60


@pytest.mark.parametrize(
    "corps, message",
    [
        ({"debut": hier_a(16), "fin": hier_a(8)}, "fin doit être après"),
        ({"debut": hier_a(8), "fin": hier_a(8) + timedelta(hours=15), "pause": 0}, "14 heures"),
        ({"pause": 8 * 60}, "pause doit être plus courte"),
        ({"debut": hier_a(8) - timedelta(days=2), "fin": hier_a(16) - timedelta(days=2)}, "trop éloignées"),
    ],
)
def test_des_heures_incoherentes_sont_refusees(client, monde, corps, message):
    ana = monde["Ana"]
    r = _saisir(client, ana["entetes"], ana["creneau"], **corps)
    assert r.status_code == 422 and message in r.json()["detail"]


def test_les_heures_ne_peuvent_pas_etre_dans_le_futur(client, monde):
    ana = monde["Ana"]
    maintenant = heure.maintenant()
    r = _saisir(client, ana["entetes"], ana["creneau"], debut=hier_a(8), fin=maintenant + timedelta(hours=2), pause=0)
    assert r.status_code == 422 and "futur" in r.json()["detail"]


def test_pas_de_releve_sur_un_creneau_non_valide_ou_pas_commence(client, agence, monde):
    ana = monde["Ana"]
    demain = heure.maintenant() + timedelta(days=1)
    futur = client.post(
        f"/missions/{monde['mission']}/affectations",
        json={"id_interimaire": ana["id"], "debut": demain.isoformat(), "fin": (demain + timedelta(hours=6)).isoformat()},
        headers=agence,
    ).json()["id_affectation"]
    assert _saisir(client, ana["entetes"], futur).status_code == 409  # proposé et pas encore commencé

    ancien = hier_a(8) - timedelta(days=5)
    vieille_mission = aide.creer_mission(client, agence, monde["entreprise"], ancien - timedelta(hours=1), jours=1)
    non_valide = client.post(
        f"/missions/{vieille_mission}/affectations",
        json={"id_interimaire": ana["id"], "debut": ancien.isoformat(), "fin": (ancien + timedelta(hours=6)).isoformat()},
        headers=agence,
    ).json()["id_affectation"]
    r = _saisir(client, ana["entetes"], non_valide, debut=ancien, fin=ancien + timedelta(hours=6))
    assert r.status_code == 409 and "validé" in r.json()["detail"]


def test_une_personne_ne_touche_pas_au_creneau_d_une_autre(client, monde):
    ana, ben = monde["Ana"], monde["Ben"]
    assert _saisir(client, ana["entetes"], ben["creneau"]).status_code == 404
    assert [c["id_affectation"] for c in client.get("/moi/releves", headers=ana["entetes"]).json()] == [ana["creneau"]]


def test_l_agence_n_entre_pas_dans_les_releves_de_l_espace_personnel(client, agence, monde):
    assert client.get("/moi/releves", headers=agence).status_code == 403
    assert client.get("/moi/releves").status_code == 401


# --- validation et contestation -----------------------------------------------------------------------------------------


def _releve_de(client, entetes_personne):
    return client.get("/moi/releves", headers=entetes_personne).json()[0]["releve"]["id_releve"]


def test_l_agence_valide_et_le_releve_ne_bouge_plus(client, agence, monde):
    ana = monde["Ana"]
    _saisir(client, ana["entetes"], ana["creneau"])
    id_releve = _releve_de(client, ana["entetes"])

    r = client.post(f"/releves/{id_releve}/valider", headers=agence)
    assert r.status_code == 200 and r.json()["statut"] == "valide" and r.json()["valide_par"] == "agence"
    assert _saisir(client, ana["entetes"], ana["creneau"], pause=0).status_code == 409
    assert client.post(f"/releves/{id_releve}/valider", headers=agence).status_code == 409
    assert client.post(f"/releves/{id_releve}/contester", json={"motif": "non"}, headers=agence).status_code == 409


def test_un_releve_conteste_se_ressaisit_et_le_motif_disparait(client, agence, monde):
    ana = monde["Ana"]
    _saisir(client, ana["entetes"], ana["creneau"])
    id_releve = _releve_de(client, ana["entetes"])

    assert client.post(f"/releves/{id_releve}/contester", json={"motif": "  "}, headers=agence).status_code == 422
    r = client.post(f"/releves/{id_releve}/contester", json={"motif": "Fin à 15 h selon l'entreprise"}, headers=agence)
    assert r.json()["statut"] == "conteste"
    assert client.post(f"/releves/{id_releve}/valider", headers=agence).status_code == 409  # d'abord ressaisir

    vu = client.get("/moi/releves", headers=ana["entetes"]).json()[0]["releve"]
    assert vu["statut"] == "conteste" and "15 h" in vu["motif_contestation"]

    nouveau = _saisir(client, ana["entetes"], ana["creneau"], fin=hier_a(15), pause=0).json()["releve"]
    assert nouveau["statut"] == "saisi" and nouveau["motif_contestation"] is None


def test_l_agence_saisit_a_la_place_de_la_personne(client, agence, monde):
    ana = monde["Ana"]
    r = client.put(f"/releves/affectation/{ana['creneau']}", json=_heures(), headers=agence)
    assert r.status_code == 200 and r.json()["saisi_par"] == "agence" and r.json()["interimaire_nom"] == "Ana Test"


def test_les_creneaux_sans_releve_sont_a_relancer(client, agence, monde):
    ana, ben = monde["Ana"], monde["Ben"]
    _saisir(client, ana["entetes"], ana["creneau"])
    manquants = client.get("/releves/manquants", headers=agence).json()
    assert [x["id_affectation"] for x in manquants] == [ben["creneau"]]


def test_la_liste_se_filtre_par_statut(client, agence, monde):
    for prenom in ("Ana", "Ben"):
        _saisir(client, monde[prenom]["entetes"], monde[prenom]["creneau"])
    id_ana = _releve_de(client, monde["Ana"]["entetes"])
    client.post(f"/releves/{id_ana}/valider", headers=agence)
    assert len(client.get("/releves", headers=agence).json()) == 2
    assert [r["interimaire_nom"] for r in client.get("/releves?statut=valide", headers=agence).json()] == ["Ana Test"]
    assert [r["interimaire_nom"] for r in client.get("/releves?statut=saisi", headers=agence).json()] == ["Ben Test"]


# --- export pour la paie ------------------------------------------------------------------------------------------------


def test_l_export_ne_contient_que_les_heures_validees(client, agence, monde):
    for prenom in ("Ana", "Ben"):
        _saisir(client, monde[prenom]["entetes"], monde[prenom]["creneau"])
    client.post(f"/releves/{_releve_de(client, monde['Ana']['entetes'])}/valider", headers=agence)

    periode = {"du": (hier_a(0) - timedelta(days=1)).isoformat(), "au": (hier_a(0) + timedelta(days=2)).isoformat()}
    r = client.get("/releves/export.csv", params=periode, headers=agence)
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    lignes = r.text.lstrip("﻿").strip().split("\r\n")
    assert lignes[0].startswith("Intérimaire;Entreprise")
    assert len(lignes) == 2 and "Ana Test" in lignes[1] and "7,50" in lignes[1] and "agence" in lignes[1]
    assert "Ben" not in r.text


def test_l_export_neutralise_les_formules(client, agence):
    entreprise = aide.creer_entreprise(client, agence, nom="=CMD()")
    mission = aide.creer_mission(client, agence, entreprise, hier_a(8))
    iid, _ = aide.creer_interimaire(client, agence, "Cleo")
    creneau = aide.creneau_valide(client, agence, mission, iid, hier_a(8), hier_a(16))
    id_releve = client.put(f"/releves/affectation/{creneau}", json=_heures(), headers=agence).json()["id_releve"]
    client.post(f"/releves/{id_releve}/valider", headers=agence)
    periode = {"du": (hier_a(0) - timedelta(days=1)).isoformat(), "au": (hier_a(0) + timedelta(days=2)).isoformat()}
    assert "'=CMD()" in client.get("/releves/export.csv", params=periode, headers=agence).text


def test_l_export_refuse_une_periode_incorrecte_et_un_compte_en_lecture_seule(client, agence, monde):
    periode = {"du": hier_a(0).isoformat(), "au": (hier_a(0) - timedelta(days=1)).isoformat()}
    assert client.get("/releves/export.csv", params=periode, headers=agence).status_code == 422
    lecteur = aide.connecter_agence(client, email="lecteur@agence.fr", role="lecteur")
    bonne = {"du": (hier_a(0) - timedelta(days=1)).isoformat(), "au": hier_a(0).isoformat()}
    assert client.get("/releves/export.csv", params=bonne, headers=lecteur).status_code == 403


def test_effacer_la_personne_efface_le_motif_de_contestation(client, agence, monde):
    ana = monde["Ana"]
    _saisir(client, ana["entetes"], ana["creneau"])
    id_releve = _releve_de(client, ana["entetes"])
    client.post(f"/releves/{id_releve}/contester", json={"motif": "Arrêt maladie ce jour-là"}, headers=agence)
    from app import models as m
    from app.services import rgpd

    with client.Session() as db:
        rgpd.anonymiser_interimaire(db.get(m.Interimaire, ana["id"]))
        db.commit()
        assert db.get(m.ReleveHeures, id_releve).motif_contestation is None
