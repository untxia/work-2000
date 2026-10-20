"""Messagerie : préparer, valider d'un clic, envoyer (ou échouer avec une raison)."""

import io
import itertools
import json
import smtplib
import urllib.error
import urllib.request
from datetime import datetime, timedelta

import pytest

from app import models as m
from app.config import settings
from app.services.fournisseurs import vers_international

JOUR = timedelta(days=1)


@pytest.fixture()
def reglages():
    """Change des réglages le temps d'un test et les remet ensuite."""
    initiaux: dict[str, object] = {}

    def definir(**valeurs: object) -> None:
        for nom, valeur in valeurs.items():
            initiaux.setdefault(nom, getattr(settings, nom))
            object.__setattr__(settings, nom, valeur)

    yield definir
    for nom, valeur in initiaux.items():
        object.__setattr__(settings, nom, valeur)


def _interimaire(client, **extra):
    corps = {"prenom": "Marc", "nom": "Lacaze", "email": "marc@exemple.fr", "telephone": "0600000001",
             "consentement_contact": True, **extra}
    return client.post("/interimaires/", json=corps).json()["id_interimaire"]


def _preparer(client, destinataire, **corps):
    r = client.post("/messages/", json={"destinataires": [destinataire], **corps})
    assert r.status_code == 201, r.text
    return r.json()[0]


def test_modeles_sans_nom_ni_prenom(client):
    modeles = {x["id"]: x["variables"] for x in client.get("/messages/modeles").json()}
    assert modeles["prevenance_suppression"] == ["annees", "date_suppression"]
    assert modeles["mission_validee"] == ["metier", "entreprise", "localisation", "debut", "fin"]
    assert "prenom" not in modeles["confirmation_candidat"]


def test_preparation_depuis_un_modele(client):
    iid = _interimaire(client, canal_prefere="sms")
    msg = _preparer(client, {"type": "interimaire", "id": iid}, modele="mission_validee",
                    variables={"metier": "Boucher", "entreprise": "Lafont", "localisation": "Pau",
                               "debut": "02/11", "fin": "06/11"})
    assert msg["statut"] == "a_valider"
    assert msg["canal"] == "sms"  # canal habituel du destinataire
    assert msg["destinataire_nom"] == "Marc Lacaze"
    assert msg["contenu"].startswith("Bonjour Marc,")
    assert msg["objet"] == "Votre mission est confirmée"


def test_variables_manquantes_et_modele_inconnu(client):
    iid = _interimaire(client)
    dest = {"type": "interimaire", "id": iid}
    r = client.post("/messages/", json={"destinataires": [dest], "modele": "mission_validee"})
    assert r.status_code == 422 and "metier" in r.json()["detail"]
    assert client.post("/messages/", json={"destinataires": [dest], "modele": "nimporte"}).status_code == 422
    assert client.post("/messages/", json={"destinataires": [dest]}).status_code == 422
    unknown = {"type": "interimaire", "id": 999}
    assert client.post("/messages/", json={"destinataires": [unknown], "contenu": "x"}).status_code == 404


def test_sans_fournisseur_l_envoi_echoue_avec_une_raison_puis_peut_etre_renvoye(client, reglages):
    iid = _interimaire(client)
    msg = _preparer(client, {"type": "interimaire", "id": iid}, contenu="Bonjour", objet="Test")

    echec = client.post(f"/messages/{msg['id_message']}/valider").json()
    assert echec["statut"] == "echec"
    assert "Aucun fournisseur" in echec["erreur"]

    reglages(messagerie_fournisseur="journal")
    ok = client.post(f"/messages/{msg['id_message']}/valider").json()
    assert ok["statut"] == "envoye" and ok["fournisseur"] == "journal"
    assert ok["envoye_le"] and ok["erreur"] is None
    assert client.post(f"/messages/{msg['id_message']}/valider").status_code == 409


def test_pas_d_envoi_sans_consentement_de_contact(client, reglages):
    reglages(messagerie_fournisseur="journal")
    iid = _interimaire(client, consentement_contact=False)
    msg = _preparer(client, {"type": "interimaire", "id": iid}, contenu="Bonjour")
    r = client.post(f"/messages/{msg['id_message']}/valider").json()
    assert r["statut"] == "echec" and "consentement" in r["erreur"]


def test_canal_sans_coordonnee(client, reglages):
    reglages(messagerie_fournisseur="journal")
    iid = _interimaire(client, telephone=None)
    msg = _preparer(client, {"type": "interimaire", "id": iid}, contenu="Bonjour", canal="sms")
    r = client.post(f"/messages/{msg['id_message']}/valider").json()
    assert r["statut"] == "echec" and "numéro de téléphone" in r["erreur"]


def test_retouche_refus_et_etats_finaux(client):
    iid = _interimaire(client)
    msg = _preparer(client, {"type": "interimaire", "id": iid}, contenu="Brouillon")
    mid = msg["id_message"]

    r = client.patch(f"/messages/{mid}", json={"contenu": "Version finale", "canal": "whatsapp"}).json()
    assert r["contenu"] == "Version finale" and r["canal"] == "whatsapp"

    assert client.post(f"/messages/{mid}/refuser").json()["statut"] == "refuse"
    assert client.post(f"/messages/{mid}/refuser").status_code == 409
    assert client.post(f"/messages/{mid}/valider").status_code == 409
    assert client.patch(f"/messages/{mid}", json={"contenu": "x"}).status_code == 409
    assert client.get("/messages/999").status_code == 404


def test_envoi_de_profil_cree_un_message_a_valider_puis_passe_a_envoye(client, monde, reglages):
    reglages(messagerie_fournisseur="journal")
    r = client.post("/envois-profil/", json={
        "id_candidat": monde["candidat"]["id_candidat"], "id_entreprise": monde["entreprise"]["id_entreprise"],
        "id_perimetre": monde["perimetre"]["id_perimetre"], "canal": "email",
    })
    envoi = r.json()
    assert envoi["statut"] == "en_attente"

    (msg,) = client.get("/messages/", params={"statut": "a_valider"}).json()
    assert msg["destinataire_type"] == "entreprise" and msg["id_envoi"] == envoi["id_envoi"]
    assert msg["destinataire_nom"] == "Boucherie Martin"

    client.post(f"/messages/{msg['id_message']}/valider")
    suivi = client.get(f"/envois-profil/{envoi['id_envoi']}").json()
    assert suivi["statut"] == "envoye"
    assert "message envoyé par email" in suivi["log_rgpd"]


def test_validation_en_lot_continue_malgre_un_echec(client, reglages):
    reglages(messagerie_fournisseur="journal")
    bon = _interimaire(client)
    sans_consentement = _interimaire(client, email="b@exemple.fr", consentement_contact=False)
    ids = [
        _preparer(client, {"type": "interimaire", "id": i}, contenu="Bonjour")["id_message"]
        for i in (bon, sans_consentement)
    ]
    resultats = client.post("/messages/valider-lot", json={"ids": ids}).json()
    assert [x["statut"] for x in resultats] == ["envoye", "echec"]


def _faire_echoir(client, modele, id_):
    with client.Session() as db:
        personne = db.get(modele, id_)
        personne.date_dernier_contact = datetime.now() - (settings.rgpd_retention_jours + 1) * JOUR
        db.commit()


def test_prevenance_rgpd_par_message_meme_sans_consentement(client, reglages):
    reglages(messagerie_fournisseur="journal")
    iid = _interimaire(client, consentement_contact=False)
    assert client.post("/rgpd/prevenances/preparer", json={"type": "interimaire", "id": iid}).status_code == 409

    _faire_echoir(client, m.Interimaire, iid)
    prepare = client.post("/rgpd/prevenances/preparer", json={"type": "interimaire", "id": iid})
    assert prepare.status_code == 201 and prepare.json()["statut"] == "a_valider"
    # idempotent : un second appel renvoie le message déjà en attente
    assert client.post("/rgpd/prevenances/preparer", json={"type": "interimaire", "id": iid}).json() == prepare.json()

    msg = client.get(f"/messages/{prepare.json()['id_message']}").json()
    assert "supprimées de nos fichiers" in msg["contenu"]

    envoye = client.post(f"/messages/{msg['id_message']}/valider").json()
    assert envoye["statut"] == "envoye"  # la prévenance est une obligation : pas de consentement requis
    with client.Session() as db:
        assert db.get(m.Interimaire, iid).prevenu_le is not None


def test_smtp_envoie_un_mail(client, reglages, monkeypatch):
    reglages(
        messagerie_fournisseur="smtp", smtp_hote="smtp.exemple.fr", smtp_expediteur="contact@work2000.fr"
    )
    envoyes = []

    class FauxSmtp:
        def __init__(self, hote, port, timeout):
            envoyes.append(("connexion", hote, port))

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def starttls(self):
            envoyes.append(("starttls",))

        def login(self, utilisateur, mot_de_passe):
            envoyes.append(("login", utilisateur))

        def send_message(self, courrier):
            envoyes.append(("message", courrier["To"], courrier["Subject"]))

    monkeypatch.setattr(smtplib, "SMTP", FauxSmtp)

    iid = _interimaire(client)
    msg = _preparer(client, {"type": "interimaire", "id": iid}, contenu="Bonjour", objet="Sujet")
    r = client.post(f"/messages/{msg['id_message']}/valider").json()
    assert r["statut"] == "envoye" and r["fournisseur"] == "smtp"
    assert ("message", "marc@exemple.fr", "Sujet") in envoyes

    # SMS : SMTP ne sait pas faire
    sms = _preparer(client, {"type": "interimaire", "id": iid}, contenu="Bonjour", canal="sms")
    rs = client.post(f"/messages/{sms['id_message']}/valider").json()
    assert rs["statut"] == "echec" and "SMTP" in rs["erreur"]


def test_configuration_indique_ce_que_la_validation_va_faire(client, reglages):
    assert client.get("/messages/configuration").json() == {"fournisseur": "aucun", "canaux": []}
    reglages(messagerie_fournisseur="smtp")
    assert client.get("/messages/configuration").json() == {"fournisseur": "smtp", "canaux": ["email"]}
    reglages(messagerie_fournisseur="journal")
    assert client.get("/messages/configuration").json()["canaux"] == ["email", "sms", "whatsapp"]


def test_marquer_la_reponse_d_un_message_envoye(client, reglages):
    reglages(messagerie_fournisseur="journal")
    marc = _interimaire(client)
    message = _preparer(client, {"type": "interimaire", "id": marc}, canal="email", contenu="Bonjour", objet="Test")
    # pas encore envoyé : pas de réponse possible
    assert client.post(f"/messages/{message['id_message']}/reponse").status_code == 409

    assert client.post(f"/messages/{message['id_message']}/valider").json()["statut"] == "envoye"
    marque = client.post(f"/messages/{message['id_message']}/reponse").json()
    assert marque["reponse_le"] is not None

    retire = client.post(f"/messages/{message['id_message']}/reponse", params={"recue": False}).json()
    assert retire["reponse_le"] is None


# --- Brevo -------------------------------------------------------------------------------------------------

CLE_BREVO = "cle-secrete-de-test"


@pytest.fixture()
def brevo(reglages, monkeypatch):
    """Brevo configuré pour les trois canaux ; renvoie la liste des requêtes « envoyées » à Brevo."""
    reglages(
        messagerie_fournisseur="brevo",
        brevo_cle_api=CLE_BREVO,
        brevo_expediteur_email="contact@vyra.exemple",
        brevo_expediteur_sms="Vyra",
        brevo_numero_whatsapp="33700000000",
    )
    requetes: list[dict] = []

    class Reponse:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    def faux_urlopen(requete, timeout):
        requetes.append(
            {"url": requete.full_url, "cle": requete.get_header("Api-key"), "corps": json.loads(requete.data)}
        )
        return Reponse()

    monkeypatch.setattr(urllib.request, "urlopen", faux_urlopen)
    return requetes


_numero_destinataire = itertools.count(1)


def _valider(client, canal, **extra):
    """Prépare puis valide un message pour un nouvel intérimaire (adresse mail propre à chaque appel)."""
    iid = _interimaire(client, email=f"personne{next(_numero_destinataire)}@exemple.fr")
    message = _preparer(client, {"type": "interimaire", "id": iid}, contenu="Bonjour\nà demain", canal=canal, **extra)
    return client.post(f"/messages/{message['id_message']}/valider").json()


def test_numero_au_format_international():
    assert vers_international("06 00 00 00 01") == "33600000001"
    assert vers_international("+33 6 00 00 00 01") == "33600000001"
    assert vers_international("0033600000001") == "33600000001"
    assert vers_international("+44 7700 900123") == "447700900123"


def test_brevo_envoie_un_mail(client, brevo):
    resultat = _valider(client, "email", objet="Une mission")
    assert resultat["statut"] == "envoye" and resultat["fournisseur"] == "brevo"
    requete = brevo[0]
    assert requete["url"] == "https://api.brevo.com/v3/smtp/email"
    assert requete["cle"] == CLE_BREVO
    assert requete["corps"]["to"][0]["email"].endswith("@exemple.fr")
    assert requete["corps"]["subject"] == "Une mission"
    assert requete["corps"]["sender"]["email"] == "contact@vyra.exemple"
    assert requete["corps"]["htmlContent"] == "<p>Bonjour<br>à demain</p>"


def test_brevo_envoie_un_sms_au_format_international(client, brevo):
    assert _valider(client, "sms")["statut"] == "envoye"
    assert brevo[0]["url"] == "https://api.brevo.com/v3/transactionalSMS/send"
    assert brevo[0]["corps"] == {
        "sender": "Vyra", "recipient": "33600000001", "content": "Bonjour\nà demain", "type": "transactional",
    }


def test_brevo_envoie_un_whatsapp_avec_le_texte_ou_avec_le_modele(client, brevo, reglages):
    assert _valider(client, "whatsapp")["statut"] == "envoye"
    assert brevo[0]["url"] == "https://api.brevo.com/v3/whatsapp/sendMessage"
    assert brevo[0]["corps"]["text"] == "Bonjour\nà demain"
    assert brevo[0]["corps"]["contactNumbers"] == ["33600000001"]

    reglages(brevo_modele_whatsapp=42)
    assert _valider(client, "whatsapp")["statut"] == "envoye"
    assert brevo[1]["corps"]["templateId"] == 42 and "text" not in brevo[1]["corps"]


def test_brevo_ne_propose_que_les_canaux_configures(client, brevo, reglages):
    assert client.get("/messages/configuration").json() == {"fournisseur": "brevo", "canaux": ["email", "sms", "whatsapp"]}
    reglages(brevo_expediteur_sms=None, brevo_numero_whatsapp=None)
    assert client.get("/messages/configuration").json()["canaux"] == ["email"]

    resultat = _valider(client, "sms")
    assert resultat["statut"] == "echec" and "BREVO_EXPEDITEUR_SMS" in resultat["erreur"]
    assert brevo == []  # rien n'a été envoyé à Brevo

    reglages(brevo_cle_api=None)
    assert client.get("/messages/configuration").json()["canaux"] == []
    assert "BREVO_CLE_API" in _valider(client, "email")["erreur"]


def _echec_http(monkeypatch, code, corps):
    def faux_urlopen(requete, timeout):
        raise urllib.error.HTTPError(requete.full_url, code, "erreur", {}, io.BytesIO(json.dumps(corps).encode()))

    monkeypatch.setattr(urllib.request, "urlopen", faux_urlopen)


def test_brevo_refuse_l_envoi_avec_sa_raison(client, brevo, monkeypatch):
    _echec_http(monkeypatch, 400, {"code": "invalid_parameter", "message": "Numéro invalide"})
    resultat = _valider(client, "sms")
    assert resultat["statut"] == "echec"
    assert resultat["erreur"] == "Brevo a refusé l'envoi : Numéro invalide"


def test_brevo_cle_refusee_sans_jamais_montrer_la_cle(client, brevo, monkeypatch):
    _echec_http(monkeypatch, 401, {"code": "unauthorized", "message": "Key not found"})
    resultat = _valider(client, "email")
    assert resultat["statut"] == "echec" and "clé d'API" in resultat["erreur"]
    assert CLE_BREVO not in resultat["erreur"]


def test_brevo_injoignable_est_un_echec_lisible(client, brevo, monkeypatch):
    def coupe(requete, timeout):
        raise urllib.error.URLError("pas de réseau")

    monkeypatch.setattr(urllib.request, "urlopen", coupe)
    resultat = _valider(client, "email")
    assert resultat["statut"] == "echec" and "injoignable" in resultat["erreur"]
