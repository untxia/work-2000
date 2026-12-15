"""La veille de l'agent remonte les demandes et les heures : tout ce que les entreprises et les personnes ont envoyé.

Ce qui compte : rien ne reste sans réponse sans que l'agent le signale, une fois traité le constat disparaît, et le
texte d'un message (qui peut être sensible) n'apparaît jamais dans la veille.
"""

from datetime import timedelta

import pytest

from app import heure
from app import models as m
from app.services import comptes
from tests import aide
from tests.aide import hier_a


@pytest.fixture(autouse=True)
def _essais_remis_a_zero():
    comptes.reinitialiser_essais()


@pytest.fixture()
def agence(client):
    return aide.connecter_agence(client)


def _constats(client, agence, type_=None):
    corps = client.get("/agent/vigilance", headers=agence).json()
    return [c for c in corps["constats"] if type_ is None or c["type"] == type_]


def _portail(client, agence, id_entreprise):
    cree = client.post(f"/entreprises-utilisatrices/{id_entreprise}/acces", json={}, headers=agence).json()
    return {"Authorization": f"Bearer {cree['lien'].split('#acces=')[1]}"}


def _creneau_passe(client, agence):
    """Ana a travaillé hier chez Lafont (créneau validé fini depuis plus de 24 h pour la veille)."""
    entreprise = aide.creer_entreprise(client, agence)
    mission = aide.creer_mission(client, agence, entreprise, hier_a(8) - timedelta(days=1), jours=4)
    iid, email = aide.creer_interimaire(client, agence, "Ana")
    debut = hier_a(8) - timedelta(days=1)
    creneau = aide.creneau_valide(client, agence, mission, iid, debut, debut + timedelta(hours=8))
    return {"entreprise": entreprise, "mission": mission, "id": iid, "creneau": creneau, "debut": debut,
            "entetes": aide.ouvrir_l_espace(client, agence, iid, email)}


# --- heures -------------------------------------------------------------------------------------------------------------


def test_des_heures_non_saisies_apres_24_h_sont_signalees(client, agence):
    ana = _creneau_passe(client, agence)
    constat = _constats(client, agence, "releve_manquant")
    assert [c["titre"] for c in constat] == ["Ana Test"]
    assert constat[0]["cible"] == "interimaire" and constat[0]["id_cible"] == ana["id"]


def test_des_heures_d_un_creneau_tres_recent_ne_sont_pas_encore_signalees(client, agence):
    entreprise = aide.creer_entreprise(client, agence)
    debut = heure.maintenant() - timedelta(hours=6)
    mission = aide.creer_mission(client, agence, entreprise, debut - timedelta(hours=1), jours=2)
    iid, _ = aide.creer_interimaire(client, agence, "Ana")
    aide.creneau_valide(client, agence, mission, iid, debut, debut + timedelta(hours=2))
    assert _constats(client, agence, "releve_manquant") == []


def test_le_constat_disparait_quand_les_heures_sont_saisies(client, agence):
    ana = _creneau_passe(client, agence)
    r = client.put(
        f"/moi/releves/{ana['creneau']}",
        json={"debut": ana["debut"].isoformat(), "fin": (ana["debut"] + timedelta(hours=8)).isoformat(), "pause_minutes": 0},
        headers=ana["entetes"],
    )
    assert r.status_code == 200, r.text
    assert _constats(client, agence, "releve_manquant") == []


def test_des_heures_contestees_sont_signalees_jusqu_a_la_ressaisie(client, agence):
    ana = _creneau_passe(client, agence)
    heures = {"debut": ana["debut"].isoformat(), "fin": (ana["debut"] + timedelta(hours=8)).isoformat(), "pause_minutes": 0}
    saisie = client.put(f"/moi/releves/{ana['creneau']}", json=heures, headers=ana["entetes"])
    id_releve = saisie.json()["releve"]["id_releve"]
    portail = _portail(client, agence, ana["entreprise"])
    client.post(f"/portail/releves/{id_releve}/contester", json={"motif": "Trop d'heures"}, headers=portail)
    assert len(_constats(client, agence, "releve_conteste")) == 1
    client.put(f"/moi/releves/{ana['creneau']}", json=heures, headers=ana["entetes"])
    assert _constats(client, agence, "releve_conteste") == []


def test_des_heures_que_le_client_tarde_a_valider_sont_signalees(client, agence):
    ana = _creneau_passe(client, agence)
    heures = {"debut": ana["debut"].isoformat(), "fin": (ana["debut"] + timedelta(hours=8)).isoformat(), "pause_minutes": 0}
    client.put(f"/moi/releves/{ana['creneau']}", json=heures, headers=ana["entetes"])
    assert _constats(client, agence, "releve_non_valide") == []
    with client.Session() as db:
        db.query(m.ReleveHeures).one().saisi_le = heure.maintenant() - timedelta(days=4)
        db.commit()
    constat = _constats(client, agence, "releve_non_valide")
    assert len(constat) == 1 and constat[0]["cible"] == "mission"
    portail = _portail(client, agence, ana["entreprise"])
    id_releve = client.get("/portail/releves", headers=portail).json()[0]["id_releve"]
    client.post(f"/portail/releves/{id_releve}/valider", headers=portail)
    assert _constats(client, agence, "releve_non_valide") == []


# --- besoins des entreprises --------------------------------------------------------------------------------------------


def _besoin(client, portail, **extra):
    debut = heure.maintenant() + timedelta(days=3)
    corps = {
        "metier": "Boucher", "localisation": "Pau", "date_debut": debut.isoformat(),
        "date_fin": (debut + timedelta(hours=5)).isoformat(), **extra,
    }
    r = client.post("/portail/besoins", json=corps, headers=portail)
    assert r.status_code == 201, r.text
    return r.json()


def test_un_besoin_d_entreprise_est_signale_jusqu_a_ce_qu_un_interimaire_soit_valide(client, agence):
    entreprise = aide.creer_entreprise(client, agence)
    besoin = _besoin(client, _portail(client, agence, entreprise))
    constat = _constats(client, agence, "besoin_entreprise")
    assert [(c["titre"], c["cible"], c["id_cible"]) for c in constat] == [
        ("Boucherie Lafont", "mission", besoin["id_mission"])
    ]
    assert "aucune proposition" in constat[0]["detail"]

    iid, _ = aide.creer_interimaire(client, agence, "Ana")
    from datetime import datetime
    aide.creneau_valide(
        client, agence, besoin["id_mission"], iid,
        datetime.fromisoformat(besoin["date_debut"]), datetime.fromisoformat(besoin["date_fin"]),
    )
    assert _constats(client, agence, "besoin_entreprise") == []


def test_un_besoin_annule_ou_de_l_agence_n_est_pas_signale(client, agence):
    entreprise = aide.creer_entreprise(client, agence)
    portail = _portail(client, agence, entreprise)
    besoin = _besoin(client, portail)
    client.post(f"/portail/besoins/{besoin['id_mission']}/annuler", headers=portail)
    aide.creer_mission(client, agence, entreprise, heure.maintenant() + timedelta(days=3))
    assert _constats(client, agence, "besoin_entreprise") == []


def test_un_besoin_pour_dans_moins_de_48_h_passe_devant(client, agence):
    entreprise = aide.creer_entreprise(client, agence)
    portail = _portail(client, agence, entreprise)
    lointain = _besoin(client, portail)
    proche_debut = heure.maintenant() + timedelta(hours=10)
    proche = client.post(
        "/portail/besoins",
        json={"metier": "Caissier", "localisation": "Pau", "date_debut": proche_debut.isoformat(),
              "date_fin": (proche_debut + timedelta(hours=4)).isoformat()},
        headers=portail,
    ).json()
    ordre = [c["id_cible"] for c in _constats(client, agence, "besoin_entreprise")]
    assert ordre == [proche["id_mission"], lointain["id_mission"]]


# --- contrats, acomptes, messages ---------------------------------------------------------------------------------------


def test_un_contrat_genere_mais_non_signe_est_signale_et_ne_se_masque_pas(client, agence):
    entreprise = aide.creer_entreprise(client, agence)
    debut = heure.maintenant() + timedelta(days=1)
    mission = aide.creer_mission(client, agence, entreprise, debut)
    iid, _ = aide.creer_interimaire(client, agence, "Ana")
    creneau = aide.creneau_valide(client, agence, mission, iid, debut, debut + timedelta(hours=8))
    obligation = next(
        o for o in client.get("/obligations/", headers=agence).json()
        if o["type_obligation"] == "contrat_mission" and o["id_affectation"] == creneau
    )["id_obligation"]
    client.post(f"/obligations/{obligation}/valider", headers=agence)
    client.put(
        f"/contrats/obligation/{obligation}",
        json={"motif_recours": "usage", "qualification": "Boucher", "remuneration_horaire": "13"}, headers=agence,
    )
    constat = _constats(client, agence, "contrat_non_signe")
    assert len(constat) == 1 and constat[0]["titre"] == "Ana Test"
    refus = client.post(
        "/agent/vigilance/avis", json={"cle": constat[0]["cle"], "type": "contrat_non_signe", "avis": "inutile"},
        headers=agence,
    )
    assert refus.status_code == 409


def test_un_acompte_en_attente_est_signale_jusqu_a_la_decision(client, agence):
    iid, email = aide.creer_interimaire(client, agence, "Ana")
    ana = aide.ouvrir_l_espace(client, agence, iid, email)
    id_demande = client.post("/moi/acomptes", json={"montant_euros": 120}, headers=ana).json()["id_demande"]
    constat = _constats(client, agence, "acompte_en_attente")
    assert [(c["titre"], c["detail"][:3]) for c in constat] == [("Ana Test", "120")]
    client.post(f"/acomptes/{id_demande}/accorder", headers=agence)
    assert _constats(client, agence, "acompte_en_attente") == []


def test_un_message_est_signale_sans_son_texte_jusqu_a_son_traitement(client, agence):
    iid, email = aide.creer_interimaire(client, agence, "Ana")
    ana = aide.ouvrir_l_espace(client, agence, iid, email)
    secret = "je suis en arrêt maladie"
    id_message = client.post("/moi/messages-agence", json={"contenu": secret}, headers=ana).json()["id_message"]
    corps = client.get("/agent/vigilance", headers=agence).text
    assert secret not in corps
    assert len(_constats(client, agence, "message_en_attente")) == 1
    client.post(f"/messages-recus/{id_message}/traiter", headers=agence)
    assert _constats(client, agence, "message_en_attente") == []


def test_une_personne_effacee_n_apparait_plus_dans_la_veille(client, agence):
    iid, email = aide.creer_interimaire(client, agence, "Ana")
    ana = aide.ouvrir_l_espace(client, agence, iid, email)
    client.post("/moi/acomptes", json={"montant_euros": 120}, headers=ana)
    from app.services import rgpd

    with client.Session() as db:
        rgpd.anonymiser_interimaire(db.get(m.Interimaire, iid))
        db.commit()
    assert _constats(client, agence, "acompte_en_attente") == []


def test_la_veille_compte_une_categorie_demandes(client, agence):
    iid, email = aide.creer_interimaire(client, agence, "Ana")
    ana = aide.ouvrir_l_espace(client, agence, iid, email)
    client.post("/moi/acomptes", json={"montant_euros": 120}, headers=ana)
    corps = client.get("/agent/vigilance", headers=agence).json()
    assert corps["par_categorie"]["demandes"] == 1
    assert corps["categories"]["demandes"] == "Demandes et heures"
