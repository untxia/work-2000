"""Comptes, connexion et rôles."""

import pytest

from app import security
from app.config import Settings
from app.services import comptes

MOT_DE_PASSE = "un-mot-de-passe-solide"


@pytest.fixture(autouse=True)
def _essais_remis_a_zero():
    comptes.reinitialiser_essais()


def _creer(client, email="marie@exemple.fr", role="recruteur", nom="Marie B."):
    with client.Session() as db:
        comptes.creer_utilisateur(db, email=email, nom=nom, mot_de_passe=MOT_DE_PASSE, role=role)


def _connecter(client, email="marie@exemple.fr", mot_de_passe=MOT_DE_PASSE):
    return client.post("/auth/connexion", json={"email": email, "mot_de_passe": mot_de_passe})


def _entetes(client, email="marie@exemple.fr"):
    jeton = _connecter(client, email).json()["jeton"]
    return {"Authorization": f"Bearer {jeton}"}


def test_hachage_et_verification():
    stocke = comptes.hacher_mot_de_passe(MOT_DE_PASSE)
    assert MOT_DE_PASSE not in stocke
    assert stocke != comptes.hacher_mot_de_passe(MOT_DE_PASSE)  # sel aléatoire
    assert comptes.verifier_mot_de_passe(MOT_DE_PASSE, stocke)
    assert not comptes.verifier_mot_de_passe("autre-mot-de-passe", stocke)
    assert not comptes.verifier_mot_de_passe(MOT_DE_PASSE, "format-invalide")


def test_acces_ouvert_tant_qu_aucun_compte_n_existe(client):
    assert client.get("/auth/moi").json()["via"] == "acces_ouvert"
    assert client.get("/perimetres/").status_code == 200


def test_des_qu_un_compte_existe_l_authentification_est_exigee(client):
    _creer(client)
    assert client.get("/perimetres/").status_code == 401
    assert client.get("/perimetres/", headers=_entetes(client)).status_code == 200
    assert client.get("/health").status_code == 200  # la sonde reste publique


def test_connexion_et_profil(client):
    _creer(client, role="admin")
    r = _connecter(client)
    assert r.status_code == 200
    assert r.json()["role"] == "admin" and r.json()["nom"] == "Marie B."
    moi = client.get("/auth/moi", headers=_entetes(client)).json()
    assert moi == {"email": "marie@exemple.fr", "nom": "Marie B.", "role": "admin", "via": "jeton"}


def test_mauvais_identifiants_meme_message(client):
    _creer(client)
    inconnu = _connecter(client, "inconnu@exemple.fr")
    faux = _connecter(client, mot_de_passe="mauvais-mot-de-passe")
    assert inconnu.status_code == faux.status_code == 401
    assert inconnu.json() == faux.json()


def test_blocage_apres_plusieurs_echecs(client):
    _creer(client)
    for _ in range(5):
        assert _connecter(client, mot_de_passe="mauvais-mot-de-passe-x").status_code == 401
    assert _connecter(client).status_code == 429  # même le bon mot de passe est refusé un moment


def test_compte_desactive_ou_jeton_falsifie_refuse(client):
    _creer(client, "admin@exemple.fr", "admin")
    _creer(client)
    admin = _entetes(client, "admin@exemple.fr")
    utilisateur = _entetes(client)

    uid = next(u for u in client.get("/utilisateurs/", headers=admin).json() if u["email"] == "marie@exemple.fr")
    assert client.patch(f"/utilisateurs/{uid['id_utilisateur']}", json={"actif": False}, headers=admin).status_code == 200
    assert client.get("/perimetres/", headers=utilisateur).status_code == 401
    assert _connecter(client).status_code == 401
    assert client.get("/perimetres/", headers={"Authorization": "Bearer pas.un.jeton"}).status_code == 401


def test_lecteur_en_lecture_seule(client):
    _creer(client, role="lecteur")
    h = _entetes(client)
    assert client.get("/perimetres/", headers=h).status_code == 200
    r = client.post("/perimetres/", json={"localisation": "Pau"}, headers=h)
    assert r.status_code == 403 and "lecture seule" in r.json()["detail"]


def test_recruteur_ecrit_mais_ne_gere_pas_les_comptes(client):
    _creer(client)
    h = _entetes(client)
    assert client.post("/perimetres/", json={"localisation": "Pau"}, headers=h).status_code == 201
    assert client.get("/utilisateurs/", headers=h).status_code == 403
    assert client.post("/rgpd/purge", headers=h).status_code == 403


def test_admin_gere_les_comptes(client):
    _creer(client, role="admin")
    h = _entetes(client)
    r = client.post("/utilisateurs/", headers=h, json={
        "email": "paul@exemple.fr", "nom": "Paul", "mot_de_passe": MOT_DE_PASSE, "role": "lecteur"})
    assert r.status_code == 201 and r.json()["role"] == "lecteur"
    assert "mot_de_passe" not in r.text and "hash" not in r.text
    assert client.post("/utilisateurs/", headers=h, json={
        "email": "paul@exemple.fr", "nom": "P", "mot_de_passe": MOT_DE_PASSE}).status_code == 409
    assert client.post("/utilisateurs/", headers=h, json={
        "email": "x@exemple.fr", "nom": "X", "mot_de_passe": "court"}).status_code == 422
    assert client.post("/rgpd/purge", headers=h).status_code == 200


def test_un_admin_ne_peut_pas_se_retirer_ses_droits(client):
    _creer(client, role="admin")
    h = _entetes(client)
    moi = client.get("/utilisateurs/", headers=h).json()[0]["id_utilisateur"]
    assert client.patch(f"/utilisateurs/{moi}", json={"role": "lecteur"}, headers=h).status_code == 409
    assert client.patch(f"/utilisateurs/{moi}", json={"actif": False}, headers=h).status_code == 409


def test_changement_de_mot_de_passe(client):
    _creer(client)
    h = _entetes(client)
    def changer(ancien, nouveau):
        return client.post("/auth/mot-de-passe", headers=h, json={"ancien": ancien, "nouveau": nouveau})

    assert changer("faux", "nouveau-mot-de-passe").status_code == 403
    assert changer(MOT_DE_PASSE, "court").status_code == 422
    r = changer(MOT_DE_PASSE, "nouveau-mot-de-passe")
    assert r.status_code == 204
    assert _connecter(client).status_code == 401
    assert _connecter(client, mot_de_passe="nouveau-mot-de-passe").status_code == 200


def test_la_cle_de_service_garde_les_droits_de_recruteur(client, monkeypatch):
    monkeypatch.setattr(security, "settings", Settings(api_key="secret"))
    h = {"Authorization": "Bearer secret"}
    assert client.get("/auth/moi", headers=h).json()["role"] == "recruteur"
    assert client.post("/perimetres/", json={"localisation": "Pau"}, headers=h).status_code == 201
    assert client.get("/utilisateurs/", headers=h).status_code == 403


def test_en_production_aucun_acces_ouvert(client, monkeypatch):
    monkeypatch.setattr(security, "settings", Settings(env="production", jwt_secret="x"))
    assert client.get("/perimetres/").status_code == 401


def test_le_journal_rgpd_d_un_envoi_nomme_l_acteur(client, monde):
    _creer(client)
    h = _entetes(client)
    corps = {
        "id_candidat": monde["candidat"]["id_candidat"],
        "id_entreprise": monde["entreprise"]["id_entreprise"],
        "id_perimetre": monde["perimetre"]["id_perimetre"],
    }
    envoi = client.post("/envois-profil/", json=corps, headers=h).json()
    assert "par marie@exemple.fr" in envoi["log_rgpd"]
    suivi = client.patch(f"/envois-profil/{envoi['id_envoi']}", json={"statut": "lu"}, headers=h).json()
    assert "statut -> lu (par marie@exemple.fr)" in suivi["log_rgpd"]
