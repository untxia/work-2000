"""Un profil proposé à une entreprise reste anonyme : ni nom, ni prénom, ni email, ni téléphone du candidat."""

import pytest

from app import models as m
from app.config import settings
from app.services import anonymat
from tests.test_workflow import envoi_body


@pytest.fixture()
def journal():
    avant = settings.messagerie_fournisseur
    object.__setattr__(settings, "messagerie_fournisseur", "journal")
    yield
    object.__setattr__(settings, "messagerie_fournisseur", avant)


def _envoyer_le_profil(client, monde):
    r = client.post("/envois-profil/", json=envoi_body(monde))
    assert r.status_code == 201, r.text
    messages = client.get("/messages/", params={"statut": "a_valider"}).json()
    assert len(messages) == 1
    return messages[0]


def test_le_message_a_l_entreprise_ne_contient_aucune_information_personnelle(client, monde):
    client.patch(f"/candidats/{monde['candidat']['id_candidat']}", json={"telephone": "06 12 34 56 78"})
    message = _envoyer_le_profil(client, monde)

    texte = f"{message['objet']}\n{message['contenu']}"
    for interdit in ("Jean", "Dupont", "jean@example.com", "06 12 34 56 78", "0612345678"):
        assert interdit not in texte
    # ce qui est utile à l'entreprise y est
    assert "Boucher" in message["contenu"]
    assert "Désossage" in message["contenu"]
    assert "5 ans" in message["contenu"]


def test_le_message_porte_une_reference_qui_n_est_pas_l_identifiant_du_candidat(client, monde):
    message = _envoyer_le_profil(client, monde)
    assert "Référence : P-" in message["contenu"]
    assert message["objet"].startswith("Proposition de profil P-")
    assert f"#{monde['candidat']['id_candidat']}" not in message["contenu"]


def test_le_message_ne_montre_plus_de_score(client, monde):
    message = _envoyer_le_profil(client, monde)
    assert "score" not in message["contenu"].lower()
    assert "%" not in message["contenu"]


def test_un_texte_retouche_avec_le_nom_du_candidat_est_refuse_a_l_envoi(client, monde, journal):
    message = _envoyer_le_profil(client, monde)
    client.patch(f"/messages/{message['id_message']}", json={"contenu": message["contenu"] + "\nIl s'appelle Jean Dupont."})

    r = client.post(f"/messages/{message['id_message']}/valider")
    assert r.status_code == 200
    assert r.json()["statut"] == "echec"
    assert "son nom" in r.json()["erreur"] and "son prénom" in r.json()["erreur"]
    assert "anonyme" in r.json()["erreur"]

    # une fois le texte corrigé, l'envoi réussit
    client.patch(f"/messages/{message['id_message']}", json={"contenu": message["contenu"]})
    assert client.post(f"/messages/{message['id_message']}/valider").json()["statut"] == "envoye"


def test_l_email_et_le_telephone_sont_aussi_detectes(client, monde, journal):
    client.patch(f"/candidats/{monde['candidat']['id_candidat']}", json={"telephone": "06 12 34 56 78"})
    message = _envoyer_le_profil(client, monde)
    client.patch(
        f"/messages/{message['id_message']}",
        json={"contenu": "Contact : jean@example.com ou 06.12.34.56.78"},
    )
    erreur = client.post(f"/messages/{message['id_message']}/valider").json()["erreur"]
    assert "son email" in erreur and "son téléphone" in erreur


def test_un_message_a_une_entreprise_sans_envoi_n_est_pas_controle(client, monde, journal):
    """Le contrôle vise les profils proposés ; un message libre à l'entreprise n'a pas de candidat associé."""
    r = client.post("/messages/", json={
        "destinataires": [{"type": "entreprise", "id": monde["entreprise"]["id_entreprise"]}],
        "contenu": "Bonjour, point sur votre contrat.",
    })
    assert client.post(f"/messages/{r.json()[0]['id_message']}/valider").json()["statut"] == "envoye"


def test_detection_par_mot_entier_et_sans_casse():
    candidat = m.Candidat(prenom="Léa", nom="Roux", email="lea@exemple.fr", telephone="0601020304")
    assert anonymat.informations_personnelles(candidat, "Profil de LÉA ROUX") == ["son nom", "son prénom"]
    # « roux » dans un autre mot n'est pas le nom
    assert anonymat.informations_personnelles(candidat, "Un travailleur sérieux, plus rouxbarbe") == []
    assert anonymat.informations_personnelles(candidat, "appeler le 06 01 02 03 04") == ["son téléphone"]
    assert anonymat.informations_personnelles(candidat, None, "") == []


def test_les_noms_trop_courts_ne_sont_pas_cherches():
    candidat = m.Candidat(prenom="Li", nom="Wu", email="li@exemple.fr", telephone=None)
    assert anonymat.informations_personnelles(candidat, "Li Wu est disponible") == []
    assert anonymat.informations_personnelles(candidat, "li@exemple.fr") == ["son email"]


def test_la_reference_est_opaque():
    assert anonymat.reference_profil(12) == "P-00012"
