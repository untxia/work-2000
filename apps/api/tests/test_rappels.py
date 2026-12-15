"""Les rappels de l'agent : contrats à signer, heures à saisir, à corriger et à valider par le client.

Ce qui compte : l'agent ne fait que préparer des messages à valider (rien ne part sans clic humain), il ne relance
pas en boucle, il respecte le consentement, il regroupe les créneaux d'une personne, et il ne relance pas un point
que l'agence a jugé « pas pertinent ».
"""

from datetime import timedelta

import pytest

from app import heure
from app import models as m
from app.services import comptes, rappels
from tests import aide
from tests.aide import hier_a


@pytest.fixture(autouse=True)
def _essais_remis_a_zero():
    comptes.reinitialiser_essais()


@pytest.fixture()
def agence(client):
    return aide.connecter_agence(client)


def _preparer(client, agence):
    r = client.post("/agent/rappels", headers=agence)
    assert r.status_code == 200, r.text
    return r.json()


def _messages(client, agence, statut="a_valider"):
    return client.get("/messages/", params={"statut": statut}, headers=agence).json()


def _heures_passees(client, agence, prenom="Ana", **extra):
    """Une personne dont le créneau d'hier n'a pas d'heures saisies (relevé manquant pour la veille)."""
    entreprise = aide.creer_entreprise(client, agence)
    debut = hier_a(8) - timedelta(days=1)
    mission = aide.creer_mission(client, agence, entreprise, debut, jours=4)
    iid, email = aide.creer_interimaire(client, agence, prenom, **extra)
    creneau = aide.creneau_valide(client, agence, mission, iid, debut, debut + timedelta(hours=8))
    return {"entreprise": entreprise, "mission": mission, "id": iid, "creneau": creneau, "debut": debut, "email": email}


def _saisir(client, agence, p):
    entetes = aide.ouvrir_l_espace(client, agence, p["id"], p["email"])
    heures = {"debut": p["debut"].isoformat(), "fin": (p["debut"] + timedelta(hours=8)).isoformat(), "pause_minutes": 0}
    assert client.put(f"/moi/releves/{p['creneau']}", json=heures, headers=entetes).status_code == 200
    return entetes


# --- heures à saisir ----------------------------------------------------------------------------------------------------


def test_une_personne_sans_heures_recoit_un_rappel_a_valider(client, agence):
    ana = _heures_passees(client, agence)
    resultat = _preparer(client, agence)
    assert resultat["prepares"] == 1
    (message,) = _messages(client, agence)
    assert message["template_id"] == "rappel_heures_a_saisir"
    assert message["destinataire_type"] == "interimaire" and message["destinataire_id"] == ana["id"]
    assert "Boucher chez Boucherie Lafont" in message["contenu"]
    # rien n'est parti : seul un clic humain envoie
    assert _messages(client, agence, "envoye") == []


def test_les_heures_saisies_ne_sont_plus_relancees(client, agence):
    ana = _heures_passees(client, agence)
    _saisir(client, agence, ana)
    assert _preparer(client, agence)["prepares"] == 0


def test_plusieurs_creneaux_d_une_personne_font_un_seul_message(client, agence):
    ana = _heures_passees(client, agence)
    debut = ana["debut"] + timedelta(days=1)
    aide.creneau_valide(client, agence, ana["mission"], ana["id"], debut, debut + timedelta(hours=8))
    assert _preparer(client, agence)["prepares"] == 1
    (message,) = _messages(client, agence)
    assert message["contenu"].count("- Boucher") == 2


# --- pas de relance en boucle -------------------------------------------------------------------------------------------


def test_pas_de_nouveau_rappel_tant_que_le_premier_attend(client, agence):
    _heures_passees(client, agence)
    _preparer(client, agence)
    resultat = _preparer(client, agence)
    assert resultat["prepares"] == 0 and resultat["ignores"] == {rappels.RAISON_DEJA_RELANCE: 1}
    assert len(_messages(client, agence)) == 1


def test_un_rappel_refuse_n_est_pas_repropose_avant_le_delai(client, agence):
    _heures_passees(client, agence)
    _preparer(client, agence)
    id_message = _messages(client, agence)[0]["id_message"]
    assert client.post(f"/messages/{id_message}/refuser", headers=agence).status_code == 200
    assert _preparer(client, agence)["prepares"] == 0
    with client.Session() as db:
        db.query(m.Message).one().cree_le = heure.maintenant() - rappels.DELAI_RAPPEL - timedelta(hours=1)
        db.commit()
    assert _preparer(client, agence)["prepares"] == 1


def test_apres_trois_rappels_l_agent_laisse_l_agence_appeler(client, agence):
    ana = _heures_passees(client, agence)
    avant = heure.maintenant() - timedelta(days=5)
    with client.Session() as db:
        for jours in (0, 1, 2):
            db.add(m.Message(
                destinataire_type="interimaire", destinataire_id=ana["id"], template_id="rappel_heures_a_saisir",
                canal="email", contenu="x", statut="envoye", cree_le=avant + timedelta(days=jours),
            ))
        db.commit()
    resultat = _preparer(client, agence)
    assert resultat["prepares"] == 0 and resultat["ignores"] == {rappels.RAISON_ASSEZ_RELANCE: 1}


# --- consentement et jugement de l'agence -------------------------------------------------------------------------------


def test_sans_consentement_de_contact_rien_n_est_prepare(client, agence):
    _heures_passees(client, agence, consentement_contact=False)
    resultat = _preparer(client, agence)
    assert resultat["prepares"] == 0 and resultat["ignores"] == {rappels.RAISON_CONSENTEMENT: 1}


def test_un_point_juge_pas_pertinent_n_est_pas_relance(client, agence):
    _heures_passees(client, agence)
    constat = next(
        c for c in client.get("/agent/vigilance", headers=agence).json()["constats"] if c["type"] == "releve_manquant"
    )
    client.post(
        "/agent/vigilance/avis", json={"cle": constat["cle"], "type": "releve_manquant", "avis": "inutile"}, headers=agence
    )
    assert _preparer(client, agence)["prepares"] == 0


# --- heures contestées ---------------------------------------------------------------------------------------------------


def test_des_heures_contestees_donnent_un_rappel_de_correction(client, agence):
    ana = _heures_passees(client, agence)
    _saisir(client, agence, ana)
    cree = client.post(f"/entreprises-utilisatrices/{ana['entreprise']}/acces", json={}, headers=agence).json()
    portail = {"Authorization": f"Bearer {cree['lien'].split('#acces=')[1]}"}
    id_releve = client.get("/portail/releves", headers=portail).json()[0]["id_releve"]
    client.post(f"/portail/releves/{id_releve}/contester", json={"motif": "Trop d'heures"}, headers=portail)
    _preparer(client, agence)
    assert [x["template_id"] for x in _messages(client, agence)] == ["rappel_heures_a_corriger"]


# --- client : heures à valider -------------------------------------------------------------------------------------------


def test_le_client_qui_tarde_a_valider_recoit_un_rappel_sans_nom_ni_lien(client, agence):
    ana = _heures_passees(client, agence)
    _saisir(client, agence, ana)
    with client.Session() as db:
        db.query(m.ReleveHeures).one().saisi_le = heure.maintenant() - timedelta(days=4)
        db.commit()
    cree = client.post(f"/entreprises-utilisatrices/{ana['entreprise']}/acces", json={}, headers=agence).json()
    assert _preparer(client, agence)["prepares"] == 1
    (message,) = _messages(client, agence)
    assert message["template_id"] == "rappel_validation_heures"
    assert message["destinataire_type"] == "entreprise" and message["destinataire_id"] == ana["entreprise"]
    assert "Ana" not in message["contenu"]  # pas de nom de personne dans un mail adressé à l'entreprise
    assert cree["lien"].split("#acces=")[1] not in message["contenu"]  # le lien secret n'est jamais redonné


def test_le_client_dont_le_canal_n_a_pas_de_coordonnees_n_est_pas_relance(client, agence):
    ana = _heures_passees(client, agence)
    _saisir(client, agence, ana)
    with client.Session() as db:
        db.query(m.ReleveHeures).one().saisi_le = heure.maintenant() - timedelta(days=4)
        db.get(m.EntrepriseUtilisatrice, ana["entreprise"]).canal_prefere = "sms"  # une entreprise n'a pas de téléphone
        db.commit()
    resultat = _preparer(client, agence)
    assert resultat["prepares"] == 0 and resultat["ignores"] == {rappels.RAISON_COORDONNEES: 1}


# --- contrats à signer ---------------------------------------------------------------------------------------------------


def test_un_contrat_non_signe_donne_un_rappel_de_signature(client, agence):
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
    _preparer(client, agence)
    (message,) = _messages(client, agence)
    assert message["template_id"] == "rappel_signature_contrat" and message["destinataire_id"] == iid
    assert "Documents" in message["contenu"]


# --- droits --------------------------------------------------------------------------------------------------------------


def test_un_lecteur_ne_peut_pas_declencher_les_rappels(client):
    lecteur = aide.connecter_agence(client, "lecteur@agence.fr", role="lecteur")
    assert client.post("/agent/rappels", headers=lecteur).status_code == 403


def test_un_message_de_rappel_valide_part_et_le_point_reste_relancable_plus_tard(client, agence, monkeypatch):
    envoyes = []

    class Faux:
        nom = "faux"

        def envoyer(self, canal, adresse, objet, contenu):
            envoyes.append(adresse)

    monkeypatch.setattr("app.services.fournisseurs.fournisseur_pour", lambda canal: Faux())
    _heures_passees(client, agence)
    _preparer(client, agence)
    assert envoyes == []
    id_message = _messages(client, agence)[0]["id_message"]
    assert client.post(f"/messages/{id_message}/valider", headers=agence).json()["statut"] == "envoye"
    assert envoyes == ["ana@exemple.fr"]
