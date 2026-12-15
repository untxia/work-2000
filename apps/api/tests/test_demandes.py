"""Demandes des personnes à l'agence (acompte, message), itinéraire et export calendrier.

Ce qui compte : une personne ne voit et ne crée que ses propres demandes, les garde-fous tiennent (plafond d'acompte,
une demande à la fois, messages en attente limités) et l'agence est la seule à décider.
"""

from datetime import timedelta
from urllib.parse import unquote

import pytest

from app import heure
from app import models as m
from app.config import settings
from app.services import comptes, espace, rgpd
from tests import aide


@pytest.fixture(autouse=True)
def _essais_remis_a_zero():
    comptes.reinitialiser_essais()


@pytest.fixture()
def agence(client):
    return aide.connecter_agence(client)


@pytest.fixture()
def monde(client, agence):
    gens = {}
    for prenom in ("Ana", "Ben"):
        iid, email = aide.creer_interimaire(client, agence, prenom)
        gens[prenom] = {"id": iid, "entetes": aide.ouvrir_l_espace(client, agence, iid, email)}
    return gens


# --- acomptes -----------------------------------------------------------------------------------------------------------


def test_la_personne_demande_un_acompte_et_l_agence_l_accorde(client, agence, monde):
    ana = monde["Ana"]
    r = client.post("/moi/acomptes", json={"montant_euros": 150}, headers=ana["entetes"])
    assert r.status_code == 201, r.text
    assert r.json()["statut"] == "en_attente"
    id_demande = r.json()["id_demande"]

    en_attente = client.get("/acomptes?statut=en_attente", headers=agence).json()
    assert [(d["interimaire_nom"], d["montant_euros"]) for d in en_attente] == [("Ana Test", 150)]

    accord = client.post(f"/acomptes/{id_demande}/accorder", headers=agence)
    assert accord.status_code == 200
    assert accord.json()["statut"] == "accordee" and accord.json()["traite_par"] == "agent@agence.fr"
    assert client.get("/moi/acomptes", headers=ana["entetes"]).json()[0]["statut"] == "accordee"


def test_l_agence_refuse_un_acompte_avec_un_motif_que_la_personne_voit(client, agence, monde):
    ana = monde["Ana"]
    id_demande = client.post("/moi/acomptes", json={"montant_euros": 100}, headers=ana["entetes"]).json()["id_demande"]
    assert client.post(f"/acomptes/{id_demande}/refuser", json={"motif": " "}, headers=agence).status_code == 422
    r = client.post(f"/acomptes/{id_demande}/refuser", json={"motif": "Pas assez d'heures ce mois-ci"}, headers=agence)
    assert r.status_code == 200 and r.json()["statut"] == "refusee"
    vue = client.get("/moi/acomptes", headers=ana["entetes"]).json()[0]
    assert vue["motif_refus"] == "Pas assez d'heures ce mois-ci"


def test_une_demande_deja_traitee_ne_se_retraite_pas(client, agence, monde):
    id_demande = client.post(
        "/moi/acomptes", json={"montant_euros": 100}, headers=monde["Ana"]["entetes"]
    ).json()["id_demande"]
    client.post(f"/acomptes/{id_demande}/accorder", headers=agence)
    assert client.post(f"/acomptes/{id_demande}/accorder", headers=agence).status_code == 409
    assert client.post(f"/acomptes/{id_demande}/refuser", json={"motif": "non"}, headers=agence).status_code == 409


@pytest.mark.parametrize("montant", [0, -50])
def test_un_montant_nul_ou_negatif_est_refuse(client, monde, montant):
    r = client.post("/moi/acomptes", json={"montant_euros": montant}, headers=monde["Ana"]["entetes"])
    assert r.status_code == 422


def test_l_acompte_est_plafonne(client, monde):
    ana = monde["Ana"]["entetes"]
    maximum = settings.acompte_max_euros
    assert client.post("/moi/acomptes", json={"montant_euros": maximum + 1}, headers=ana).status_code == 422
    assert client.post("/moi/acomptes", json={"montant_euros": maximum}, headers=ana).status_code == 201


def test_une_seule_demande_en_attente_a_la_fois(client, agence, monde):
    ana = monde["Ana"]["entetes"]
    id_demande = client.post("/moi/acomptes", json={"montant_euros": 50}, headers=ana).json()["id_demande"]
    assert client.post("/moi/acomptes", json={"montant_euros": 50}, headers=ana).status_code == 409
    client.post(f"/acomptes/{id_demande}/accorder", headers=agence)
    assert client.post("/moi/acomptes", json={"montant_euros": 50}, headers=ana).status_code == 201


def test_une_personne_ne_voit_pas_les_acomptes_d_une_autre(client, monde):
    client.post("/moi/acomptes", json={"montant_euros": 50}, headers=monde["Ana"]["entetes"])
    assert client.get("/moi/acomptes", headers=monde["Ben"]["entetes"]).json() == []


def test_seul_un_gestionnaire_decide_des_acomptes(client, agence, monde):
    id_demande = client.post(
        "/moi/acomptes", json={"montant_euros": 50}, headers=monde["Ana"]["entetes"]
    ).json()["id_demande"]
    lecteur = aide.connecter_agence(client, "lecteur@agence.fr", role="lecteur")
    assert client.get("/acomptes", headers=lecteur).status_code == 200
    assert client.post(f"/acomptes/{id_demande}/accorder", headers=lecteur).status_code == 403
    assert client.get("/acomptes", headers=monde["Ana"]["entetes"]).status_code == 403
    assert client.post(f"/acomptes/{id_demande}/accorder", headers=monde["Ana"]["entetes"]).status_code == 403


# --- messages à l'agence ------------------------------------------------------------------------------------------------


def test_la_personne_ecrit_a_l_agence_qui_le_traite(client, agence, monde):
    ana = monde["Ana"]["entetes"]
    r = client.post("/moi/messages-agence", json={"contenu": "  Je serai en retard demain  "}, headers=ana)
    assert r.status_code == 201 and r.json()["contenu"] == "Je serai en retard demain"

    recus = client.get("/messages-recus", headers=agence).json()
    assert [(x["interimaire_nom"], x["contenu"]) for x in recus] == [("Ana Test", "Je serai en retard demain")]

    traite = client.post(f"/messages-recus/{recus[0]['id_message']}/traiter", headers=agence)
    assert traite.status_code == 200 and traite.json()["traite_le"] is not None
    assert client.get("/messages-recus", headers=agence).json() == []
    assert len(client.get("/messages-recus?traites=true", headers=agence).json()) == 1
    assert client.get("/moi/messages-agence", headers=ana).json()[0]["traite_le"] is not None


@pytest.mark.parametrize("contenu", ["", "   ", "x" * 1001])
def test_un_message_vide_ou_trop_long_est_refuse(client, monde, contenu):
    r = client.post("/moi/messages-agence", json={"contenu": contenu}, headers=monde["Ana"]["entetes"])
    assert r.status_code == 422


def test_les_messages_en_attente_sont_limites(client, monde):
    ana = monde["Ana"]["entetes"]
    for _ in range(10):
        assert client.post("/moi/messages-agence", json={"contenu": "bonjour"}, headers=ana).status_code == 201
    assert client.post("/moi/messages-agence", json={"contenu": "bonjour"}, headers=ana).status_code == 409
    ben = monde["Ben"]["entetes"]
    assert client.post("/moi/messages-agence", json={"contenu": "bonjour"}, headers=ben).status_code == 201


def test_une_personne_ne_voit_pas_les_messages_d_une_autre(client, monde):
    client.post("/moi/messages-agence", json={"contenu": "privé"}, headers=monde["Ana"]["entetes"])
    assert client.get("/moi/messages-agence", headers=monde["Ben"]["entetes"]).json() == []


def test_les_messages_recus_sont_fermes_au_personnel(client, monde):
    assert client.get("/messages-recus", headers=monde["Ana"]["entetes"]).status_code == 403


def test_demander_ou_ecrire_repousse_l_echeance_de_conservation(client, monde):
    ancien = heure.maintenant() - timedelta(days=700)
    with client.Session() as db:
        db.get(m.Interimaire, monde["Ana"]["id"]).date_dernier_contact = ancien
        db.commit()
    client.post("/moi/messages-agence", json={"contenu": "bonjour"}, headers=monde["Ana"]["entetes"])
    with client.Session() as db:
        assert db.get(m.Interimaire, monde["Ana"]["id"]).date_dernier_contact > ancien + timedelta(days=600)


def test_l_effacement_supprime_les_messages_et_garde_les_acomptes_sans_identite(client, agence, monde):
    ana = monde["Ana"]
    client.post("/moi/messages-agence", json={"contenu": "mon problème de santé"}, headers=ana["entetes"])
    client.post("/moi/acomptes", json={"montant_euros": 80}, headers=ana["entetes"])
    with client.Session() as db:
        rgpd.anonymiser_interimaire(db.get(m.Interimaire, ana["id"]))
        db.commit()
        assert db.query(m.MessageAgence).count() == 0
        acompte = db.query(m.DemandeAcompte).one()
        assert acompte.montant_euros == 80 and acompte.interimaire.nom == "Anonyme"


# --- itinéraire et agenda -----------------------------------------------------------------------------------------------


@pytest.fixture()
def avec_creneau(client, agence, monde):
    entreprise = aide.creer_entreprise(client, agence, adresse="12 rue du Marché, Pau")
    debut = (heure.maintenant() + timedelta(days=1)).replace(hour=14, minute=0, second=0, microsecond=0)
    mission = aide.creer_mission(client, agence, entreprise, debut)
    creneau = aide.creneau_valide(client, agence, mission, monde["Ana"]["id"], debut, debut + timedelta(hours=5))
    return {"creneau": creneau, "debut": debut}


def test_le_creneau_donne_l_adresse_et_le_lien_d_itineraire(client, monde, avec_creneau):
    planning = client.get(
        "/moi/planning",
        params={"du": (heure.maintenant()).isoformat(), "au": (heure.maintenant() + timedelta(days=5)).isoformat()},
        headers=monde["Ana"]["entetes"],
    ).json()
    creneau = planning["creneaux"][0]
    assert creneau["adresse"] == "12 rue du Marché, Pau"
    assert creneau["itineraire"].startswith("https://www.google.com/maps/dir/?api=1&destination=")
    assert unquote(creneau["itineraire"].split("destination=")[1]) == "12 rue du Marché, Pau"


def test_sans_adresse_l_itineraire_utilise_la_localisation_de_la_mission():
    assert unquote(espace.lien_itineraire(None, "Pau").split("destination=")[1]) == "Pau"


def test_l_agenda_contient_mes_creneaux_valides_a_venir(client, agence, monde, avec_creneau):
    r = client.get("/moi/planning.ics", headers=monde["Ana"]["entetes"])
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/calendar")
    assert r.headers["x-content-type-options"] == "nosniff"
    texte = r.text
    assert texte.startswith("BEGIN:VCALENDAR\r\n") and texte.endswith("END:VCALENDAR\r\n")
    assert f"UID:affectation-{avec_creneau['creneau']}@vyra" in texte
    assert f"DTSTART:{avec_creneau['debut']:%Y%m%dT%H%M%S}" in texte
    assert "SUMMARY:Boucher - Boucherie Lafont" in texte
    assert "LOCATION:12 rue du Marché\\, Pau" in texte


def test_l_agenda_ne_contient_ni_les_creneaux_proposes_ni_ceux_d_une_autre(client, agence, monde, avec_creneau):
    assert "BEGIN:VEVENT" not in client.get("/moi/planning.ics", headers=monde["Ben"]["entetes"]).text
    entreprise = aide.creer_entreprise(client, agence, nom="Autre", email_contact="x@autre.fr")
    debut = avec_creneau["debut"] + timedelta(days=1)
    mission = aide.creer_mission(client, agence, entreprise, debut)
    client.post(
        f"/missions/{mission}/affectations",
        json={
            "id_interimaire": monde["Ana"]["id"], "debut": debut.isoformat(),
            "fin": (debut + timedelta(hours=4)).isoformat(),
        },
        headers=agence,
    )
    texte = client.get("/moi/planning.ics", headers=monde["Ana"]["entetes"]).text
    assert texte.count("BEGIN:VEVENT") == 1


def test_l_agenda_echappe_et_plie_les_lignes_longues():
    assert espace._echapper_ics("a;b,c\\d\ne") == "a\\;b\\,c\\\\d\\ne"
    plies = espace._plier_ics("SUMMARY:" + "é" * 100)
    assert all(len(ligne.encode()) <= 75 for ligne in plies)
    assert "".join(ligne[1:] if i else ligne for i, ligne in enumerate(plies)) == "SUMMARY:" + "é" * 100


def test_l_agenda_est_ferme_a_l_agence(client, agence):
    assert client.get("/moi/planning.ics", headers=agence).status_code == 403
