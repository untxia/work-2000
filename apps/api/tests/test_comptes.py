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


# --- Mot de passe oublié -----------------------------------------------------------------------------------

class _BoiteAuxLettres:
    """Faux fournisseur : garde les mails « envoyés » en mémoire, pour que le test lise le lien reçu."""

    def __init__(self):
        self.messages: list[str] = []

    def envoyer(self, canal, adresse, objet, contenu):
        self.messages.append(contenu)


@pytest.fixture()
def mails_en_simulation(monkeypatch):
    """Les mails partent dans une boîte en mémoire au lieu de partir vraiment."""
    from app.config import settings
    from app.services import fournisseurs

    boite = _BoiteAuxLettres()
    monkeypatch.setattr(fournisseurs, "fournisseur_pour", lambda canal: boite)
    avant = settings.url_publique
    object.__setattr__(settings, "url_publique", "https://vyra.exemple.fr")
    yield boite
    object.__setattr__(settings, "url_publique", avant)


def _lien_recu(boite) -> str | None:
    import re

    for ligne in reversed(boite.messages):
        trouve = re.search(r"https://vyra\.exemple\.fr/reinitialiser\?jeton=([\w.-]+)", ligne)
        if trouve:
            return trouve.group(1)
    return None


def test_la_simulation_n_ecrit_ni_le_contenu_ni_l_adresse_dans_les_journaux(caplog):
    """Un lien de connexion dans les journaux permettrait à qui les lit de prendre le compte."""
    from app.services.fournisseurs import FournisseurJournal

    caplog.set_level("INFO", logger="app.services.fournisseurs")
    FournisseurJournal().envoyer("email", "jeanne@exemple.fr", "Objet", "https://vyra.exemple.fr/reinitialiser?jeton=SECRET")
    journal = " ".join(caplog.messages)
    assert "SECRET" not in journal and "jeanne@" not in journal
    assert "j***@exemple.fr" in journal


def _reinitialiser(client, jeton, mot_de_passe):
    return client.post("/auth/reinitialiser", json={"jeton": jeton, "mot_de_passe": mot_de_passe})


def _demander(client, email="marie@exemple.fr"):
    return client.post("/auth/mot-de-passe-oublie", json={"email": email})


def test_la_demande_repond_pareil_que_le_compte_existe_ou_non(client, mails_en_simulation):
    _creer(client)
    connu, inconnu = _demander(client), _demander(client, "personne@exemple.fr")
    assert connu.status_code == inconnu.status_code == 202
    assert connu.json() == inconnu.json()
    assert _lien_recu(mails_en_simulation) is not None  # un seul mail est parti, pour le compte connu
    assert sum("reinitialiser?jeton=" in m for m in mails_en_simulation.messages) == 1


def test_le_lien_permet_de_choisir_un_nouveau_mot_de_passe_une_seule_fois(client, mails_en_simulation):
    _creer(client)
    _demander(client)
    jeton = _lien_recu(mails_en_simulation)

    r = _reinitialiser(client, jeton, "un-nouveau-mot-de-passe")
    assert r.status_code == 204
    assert _connecter(client, mot_de_passe="un-nouveau-mot-de-passe").status_code == 200
    assert _connecter(client).status_code == 401  # l'ancien ne marche plus

    # le lien est déjà utilisé
    r = _reinitialiser(client, jeton, "encore-un-autre-mot-de-passe")
    assert r.status_code == 400


def test_un_mot_de_passe_trop_faible_laisse_le_lien_utilisable(client, mails_en_simulation):
    _creer(client)
    _demander(client)
    jeton = _lien_recu(mails_en_simulation)
    assert _reinitialiser(client, jeton, "court").status_code == 422
    assert _reinitialiser(client, jeton, "assez-long-maintenant").status_code == 204


def test_un_jeton_de_connexion_ne_sert_pas_de_lien(client, mails_en_simulation):
    _creer(client)
    jeton_connexion = _connecter(client).json()["jeton"]
    r = _reinitialiser(client, jeton_connexion, "un-nouveau-mot-de-passe")
    assert r.status_code == 400
    assert _reinitialiser(client, "n-importe-quoi", "un-nouveau-mot-de-passe").status_code == 400


def test_un_lien_expire_ou_d_un_compte_desactive_est_refuse(client, mails_en_simulation):
    _creer(client)
    with client.Session() as db:
        utilisateur = db.query(comptes.m.Utilisateur).one()
        jeton_expire = comptes.jwt.encode(
            {"sub": str(utilisateur.id_utilisateur), "exp": 1, "e": comptes._empreinte(utilisateur)},
            comptes._cle_liens(),
            algorithm="HS256",
        )
        jeton_valide = comptes.creer_lien_reinitialisation(utilisateur)
        utilisateur.actif = False
        db.commit()
    assert _reinitialiser(client, jeton_expire, "un-nouveau-mot-de-passe").status_code == 400
    assert _reinitialiser(client, jeton_valide, "un-nouveau-mot-de-passe").status_code == 400


def test_pas_plus_de_trois_demandes_par_heure_et_par_mail(client, mails_en_simulation):
    _creer(client)
    for _ in range(5):
        assert _demander(client).status_code == 202
    assert sum("reinitialiser?jeton=" in m for m in mails_en_simulation.messages) == 3


def test_la_reinitialisation_libere_un_compte_bloque(client, mails_en_simulation):
    _creer(client)
    for _ in range(5):
        _connecter(client, mot_de_passe="faux")
    assert _connecter(client).status_code == 429
    _demander(client)
    jeton = _lien_recu(mails_en_simulation)
    assert _reinitialiser(client, jeton, "un-nouveau-mot-de-passe").status_code == 204
    assert _connecter(client, mot_de_passe="un-nouveau-mot-de-passe").status_code == 200


def test_sans_fournisseur_de_mail_la_reponse_ne_change_pas(client):
    _creer(client)
    assert _demander(client).status_code == 202  # aucun fournisseur configuré : rien ne part, rien ne se voit
