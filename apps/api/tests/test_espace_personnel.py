"""Espace personnel : comptes des intérimaires et des candidats, invitation et cloisonnement des droits."""

from datetime import datetime

import pytest

from app import models as m
from app.services import comptes

MOT_DE_PASSE = "un-mot-de-passe-solide"
NOUVEAU = "mon-nouveau-mot-de-passe"


@pytest.fixture(autouse=True)
def _essais_remis_a_zero():
    comptes.reinitialiser_essais()


def _creer_agence(client, email="agent@agence.fr", role="recruteur"):
    with client.Session() as db:
        comptes.creer_utilisateur(db, email=email, nom="Agent Test", mot_de_passe=MOT_DE_PASSE, role=role)


def _entetes(client, email="agent@agence.fr", mot_de_passe=MOT_DE_PASSE):
    r = client.post("/auth/connexion", json={"email": email, "mot_de_passe": mot_de_passe})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['jeton']}"}


@pytest.fixture()
def agence(client):
    """Un recruteur connecté : renvoie ses en-têtes."""
    _creer_agence(client)
    return _entetes(client)


def _interimaire(client, entetes, email="marc@exemple.fr", **extra):
    corps = {"prenom": "Marc", "nom": "Lacaze", "email": email, "consentement_contact": True, **extra}
    r = client.post("/interimaires/", json=corps, headers=entetes)
    assert r.status_code == 201, r.text
    return r.json()["id_interimaire"]


def _activer(client, invitation, mot_de_passe=NOUVEAU):
    """La personne ouvre son lien et choisit son mot de passe."""
    jeton = invitation["lien"].split("jeton=")[1]
    r = client.post("/auth/reinitialiser", json={"jeton": jeton, "mot_de_passe": mot_de_passe})
    assert r.status_code == 204, r.text


def test_inviter_un_interimaire_cree_son_compte_et_donne_un_lien(client, agence):
    iid = _interimaire(client, agence)
    r = client.post(f"/invitations/interimaires/{iid}", headers=agence)
    assert r.status_code == 201, r.text
    corps = r.json()
    assert corps["compte_cree"] is True and corps["email"] == "marc@exemple.fr"
    assert "/reinitialiser?jeton=" in corps["lien"]
    assert corps["mail_envoye"] is False and corps["raison_mail"]  # aucun fournisseur de mail dans ce test

    acces = client.get(f"/invitations/interimaires/{iid}", headers=agence).json()
    assert acces == {"existe": True, "actif": True, "derniere_connexion": None, "email": "marc@exemple.fr"}


def test_une_personne_sans_espace_est_indiquee_comme_telle(client, agence):
    iid = _interimaire(client, agence)
    assert client.get(f"/invitations/interimaires/{iid}", headers=agence).json()["existe"] is False


def test_reinviter_ne_cree_pas_un_second_compte(client, agence):
    iid = _interimaire(client, agence)
    client.post(f"/invitations/interimaires/{iid}", headers=agence)
    r = client.post(f"/invitations/interimaires/{iid}", headers=agence)
    assert r.json()["compte_cree"] is False
    with client.Session() as db:
        assert db.query(m.Utilisateur).filter(m.Utilisateur.id_interimaire == iid).count() == 1


def test_la_personne_cree_son_mot_de_passe_avec_le_lien_puis_se_connecte(client, agence):
    iid = _interimaire(client, agence)
    invitation = client.post(f"/invitations/interimaires/{iid}", headers=agence).json()
    _activer(client, invitation)

    connexion = client.post("/auth/connexion", json={"email": "marc@exemple.fr", "mot_de_passe": NOUVEAU})
    assert connexion.status_code == 200 and connexion.json()["role"] == "interimaire"
    moi = client.get("/auth/moi", headers={"Authorization": f"Bearer {connexion.json()['jeton']}"}).json()
    assert moi["role"] == "interimaire" and moi["via"] == "jeton"

    # un lien ne sert qu'une fois
    jeton = invitation["lien"].split("jeton=")[1]
    refus = client.post("/auth/reinitialiser", json={"jeton": jeton, "mot_de_passe": "encore-un-mot-de-passe"})
    assert refus.status_code == 400
    # et le compte n'a aucun mot de passe utilisable avant d'avoir été activé
    iid2 = _interimaire(client, agence, email="lea@exemple.fr")
    client.post(f"/invitations/interimaires/{iid2}", headers=agence)
    essai = client.post("/auth/connexion", json={"email": "lea@exemple.fr", "mot_de_passe": MOT_DE_PASSE})
    assert essai.status_code == 401


def test_un_compte_du_personnel_est_refuse_sur_toutes_les_routes_de_l_agence(client, agence):
    iid = _interimaire(client, agence)
    _activer(client, client.post(f"/invitations/interimaires/{iid}", headers=agence).json())
    jeton = client.post("/auth/connexion", json={"email": "marc@exemple.fr", "mot_de_passe": NOUVEAU}).json()["jeton"]
    perso = {"Authorization": f"Bearer {jeton}"}

    periode = "du=2026-11-01T00:00:00&au=2026-11-08T00:00:00"
    chemins = ("/interimaires/", f"/interimaires/{iid}", "/candidats/", "/missions/", "/perimetres/",
               "/entreprises-utilisatrices/", "/messages/", "/obligations/", f"/planning/?{periode}", "/utilisateurs/")
    for chemin in chemins:
        r = client.get(chemin, headers=perso)
        assert r.status_code == 403, (chemin, r.status_code)
    assert client.post("/missions/", json={}, headers=perso).status_code == 403
    assert client.post(f"/invitations/interimaires/{iid}", headers=perso).status_code == 403


def test_un_lecteur_ne_peut_pas_inviter(client):
    _creer_agence(client, "agent@agence.fr", "recruteur")
    _creer_agence(client, "lecteur@agence.fr", "lecteur")
    iid = _interimaire(client, _entetes(client))
    r = client.post(f"/invitations/interimaires/{iid}", headers=_entetes(client, "lecteur@agence.fr"))
    assert r.status_code == 403


def test_un_email_deja_pris_par_un_compte_de_l_agence_est_refuse(client, agence):
    iid = _interimaire(client, agence, email="agent@agence.fr")
    r = client.post(f"/invitations/interimaires/{iid}", headers=agence)
    assert r.status_code == 409 and "déjà" in r.json()["detail"]


def test_couper_puis_retablir_l_acces(client, agence):
    iid = _interimaire(client, agence)
    _activer(client, client.post(f"/invitations/interimaires/{iid}", headers=agence).json())
    assert client.patch(f"/invitations/interimaires/{iid}", json={"actif": False}, headers=agence).json()["actif"] is False
    connexion = {"email": "marc@exemple.fr", "mot_de_passe": NOUVEAU}
    assert client.post("/auth/connexion", json=connexion).status_code == 401
    client.patch(f"/invitations/interimaires/{iid}", json={"actif": True}, headers=agence)
    assert client.post("/auth/connexion", json=connexion).status_code == 200


def test_couper_l_acces_d_une_personne_sans_espace_donne_404(client, agence):
    iid = _interimaire(client, agence)
    assert client.patch(f"/invitations/interimaires/{iid}", json={"actif": False}, headers=agence).status_code == 404


def test_les_comptes_du_personnel_ne_figurent_pas_dans_la_gestion_des_utilisateurs(client):
    _creer_agence(client, "admin@agence.fr", "admin")
    admin = _entetes(client, "admin@agence.fr")
    iid = _interimaire(client, admin)
    client.post(f"/invitations/interimaires/{iid}", headers=admin)
    liste = client.get("/utilisateurs/", headers=admin).json()
    assert [u["email"] for u in liste] == ["admin@agence.fr"]
    with client.Session() as db:
        id_compte = db.query(m.Utilisateur).filter(m.Utilisateur.id_interimaire == iid).one().id_utilisateur
    assert client.patch(f"/utilisateurs/{id_compte}", json={"role": "admin"}, headers=admin).status_code == 404
    # on ne crée pas un compte du personnel à la main
    a_la_main = {"email": "x@y.fr", "nom": "X", "mot_de_passe": MOT_DE_PASSE, "role": "interimaire"}
    assert client.post("/utilisateurs/", json=a_la_main, headers=admin).status_code == 422


def test_un_candidat_peut_aussi_etre_invite(client, agence):
    corps = {"prenom": "Jean", "nom": "Dupont", "email": "jean@exemple.fr", "localisation": "Pau",
             "statut_disponibilite": "immédiat", "consentement_envoi": True}
    r = client.post("/candidats/", json=corps, headers=agence)
    assert r.status_code == 201, r.text
    cid = r.json()["id_candidat"]
    invitation = client.post(f"/invitations/candidats/{cid}", headers=agence).json()
    _activer(client, invitation)
    connexion = client.post("/auth/connexion", json={"email": "jean@exemple.fr", "mot_de_passe": NOUVEAU})
    assert connexion.json()["role"] == "candidat"


def test_une_personne_inconnue_donne_404(client, agence):
    assert client.post("/invitations/interimaires/999", headers=agence).status_code == 404
    assert client.get("/invitations/candidats/999", headers=agence).status_code == 404
    assert client.post("/invitations/entreprises/1", headers=agence).status_code == 422


def test_la_suppression_de_la_fiche_ferme_l_espace_personnel(client, agence):
    iid = _interimaire(client, agence)
    _activer(client, client.post(f"/invitations/interimaires/{iid}", headers=agence).json())
    jeton = client.post("/auth/connexion", json={"email": "marc@exemple.fr", "mot_de_passe": NOUVEAU}).json()["jeton"]
    assert client.get("/auth/moi", headers={"Authorization": f"Bearer {jeton}"}).status_code == 200

    with client.Session() as db:
        db.get(m.Interimaire, iid).supprime_le = datetime.now()
        db.commit()
    assert client.get("/auth/moi", headers={"Authorization": f"Bearer {jeton}"}).status_code == 401
