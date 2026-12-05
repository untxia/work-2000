"""Fournisseurs d'envoi de messages (mail, SMS, WhatsApp).

Un fournisseur sait envoyer un message sur certains canaux ; il lève `ErreurEnvoi` s'il échoue.
Le réglage `MESSAGERIE_FOURNISSEUR` choisit celui utilisé :

- `aucun`   : rien n'est configuré, tout envoi échoue avec un message clair (défaut) ;
- `journal` : simulation, le message est écrit dans les journaux et rien ne part (développement) ;
- `smtp`    : vrais mails via SMTP (SMTP_HOTE, SMTP_PORT, SMTP_UTILISATEUR, SMTP_MOT_DE_PASSE,
              SMTP_EXPEDITEUR). SMS et WhatsApp ne sont pas pris en charge ;
- `brevo`   : mails, SMS et WhatsApp par l'API de Brevo, avec une seule clé (BREVO_CLE_API). Un canal
              n'est disponible que si son réglage est rempli : voir `FournisseurBrevo`.

Pour brancher un fournisseur de SMS ou de WhatsApp : écrire une classe avec `nom`, `canaux` et
`envoyer`, puis l'ajouter dans `fournisseur_pour`.
"""

import html
import json
import logging
import smtplib
import urllib.error
import urllib.request
from email.message import EmailMessage
from typing import Protocol

from app.config import settings

logger = logging.getLogger(__name__)

#: Objet d'un mail envoyé sans objet.
OBJET_PAR_DEFAUT = "Work 2000"


class ErreurEnvoi(Exception):
    """L'envoi a échoué ; le message est destiné à l'utilisateur."""


class Fournisseur(Protocol):
    nom: str
    canaux: tuple[str, ...]

    def envoyer(self, canal: str, adresse: str, objet: str | None, contenu: str) -> None: ...


def _masquer(adresse: str) -> str:
    """« j***@exemple.fr » ou « ***89 » : assez pour s'y retrouver, pas assez pour contacter la personne."""
    if "@" in adresse:
        nom, domaine = adresse.split("@", 1)
        return f"{nom[:1]}***@{domaine}"
    return f"***{adresse[-2:]}"


class FournisseurJournal:
    """Simulation : écrit le message dans les journaux. Rien n'est réellement envoyé."""

    nom = "journal"
    canaux = ("email", "sms", "whatsapp")

    def envoyer(self, canal: str, adresse: str, objet: str | None, contenu: str) -> None:
        # Ni le contenu (il peut porter un lien de connexion) ni l'adresse complète : les journaux sont lus par d'autres.
        logger.info(
            "[SIMULATION] %s vers %s | %s (%d caractères)", canal, _masquer(adresse), objet or "(sans objet)", len(contenu)
        )


class FournisseurSmtp:
    """Mails via un serveur SMTP."""

    nom = "smtp"
    canaux = ("email",)

    def envoyer(self, canal: str, adresse: str, objet: str | None, contenu: str) -> None:
        if not (settings.smtp_hote and settings.smtp_expediteur):
            raise ErreurEnvoi("SMTP mal configuré : SMTP_HOTE et SMTP_EXPEDITEUR sont obligatoires")
        courrier = EmailMessage()
        courrier["From"] = settings.smtp_expediteur
        courrier["To"] = adresse
        courrier["Subject"] = objet or OBJET_PAR_DEFAUT
        courrier.set_content(contenu)
        try:
            with smtplib.SMTP(settings.smtp_hote, settings.smtp_port, timeout=15) as serveur:
                serveur.starttls()
                if settings.smtp_utilisateur and settings.smtp_mot_de_passe:
                    serveur.login(settings.smtp_utilisateur, settings.smtp_mot_de_passe)
                serveur.send_message(courrier)
        except (smtplib.SMTPException, OSError) as e:
            raise ErreurEnvoi(f"Envoi du mail impossible : {e}") from e


URL_BREVO = "https://api.brevo.com/v3"
DELAI_BREVO_S = 15


def vers_international(numero: str) -> str:
    """Numéro au format attendu par Brevo : chiffres seulement, indicatif compris (« 33600000001 »).

    Un numéro français commençant par 0 reçoit l'indicatif 33 ; tout autre numéro doit déjà porter
    son indicatif (avec « + » ou « 00 »).
    """
    chiffres = "".join(c for c in numero if c.isdigit())
    if numero.strip().startswith("+"):
        return chiffres
    if chiffres.startswith("00"):
        return chiffres[2:]
    if chiffres.startswith("0") and len(chiffres) == 10:
        return "33" + chiffres[1:]
    return chiffres


class FournisseurBrevo:
    """Mails, SMS et WhatsApp par l'API de Brevo (https://developers.brevo.com).

    Chaque canal a son réglage ; un canal sans réglage n'est pas proposé (`canaux`) et son envoi échoue avec
    la raison :

    - mail : BREVO_CLE_API et BREVO_EXPEDITEUR_EMAIL (adresse validée dans Brevo) ;
    - SMS : BREVO_CLE_API et BREVO_EXPEDITEUR_SMS (nom d'expéditeur de 11 caractères au plus) ;
    - WhatsApp : BREVO_CLE_API et BREVO_NUMERO_WHATSAPP (numéro WhatsApp Business relié à Brevo).

    Limites connues : le premier message WhatsApp à un contact doit passer par un modèle approuvé par Meta
    (BREVO_MODELE_WHATSAPP) ; avec un modèle, c'est le texte du modèle qui part, pas le contenu écrit dans
    Vyra. L'envoi WhatsApp n'est pas vérifié contre un vrai compte : un refus de Brevo apparaît comme échec
    du message, avec sa raison. Les réponses reçues ne sont pas lues (voir « Pièges connus »).
    """

    nom = "brevo"

    @property
    def canaux(self) -> tuple[str, ...]:
        if not settings.brevo_cle_api:
            return ()
        reglages = {
            "email": settings.brevo_expediteur_email,
            "sms": settings.brevo_expediteur_sms,
            "whatsapp": settings.brevo_numero_whatsapp,
        }
        return tuple(canal for canal, reglage in reglages.items() if reglage)

    def envoyer(self, canal: str, adresse: str, objet: str | None, contenu: str) -> None:
        if canal not in self.canaux:
            raise ErreurEnvoi(self._reglage_manquant(canal))
        if canal == "email":
            self._appeler(
                "/smtp/email",
                {
                    "sender": {"email": settings.brevo_expediteur_email, "name": settings.brevo_expediteur_nom},
                    "to": [{"email": adresse}],
                    "subject": objet or OBJET_PAR_DEFAUT,
                    "textContent": contenu,
                    "htmlContent": "<p>" + html.escape(contenu).replace("\n", "<br>") + "</p>",
                },
            )
        elif canal == "sms":
            self._appeler(
                "/transactionalSMS/send",
                {
                    "sender": settings.brevo_expediteur_sms,
                    "recipient": vers_international(adresse),
                    "content": contenu,
                    "type": settings.brevo_type_sms,
                },
            )
        else:
            corps: dict[str, object] = {
                "senderNumber": settings.brevo_numero_whatsapp,
                "contactNumbers": [vers_international(adresse)],
            }
            if settings.brevo_modele_whatsapp is not None:
                corps["templateId"] = settings.brevo_modele_whatsapp
            else:
                corps["text"] = contenu
            self._appeler("/whatsapp/sendMessage", corps)

    @staticmethod
    def _reglage_manquant(canal: str) -> str:
        if not settings.brevo_cle_api:
            return "Brevo mal configuré : BREVO_CLE_API est obligatoire"
        reglage = {"email": "BREVO_EXPEDITEUR_EMAIL", "sms": "BREVO_EXPEDITEUR_SMS", "whatsapp": "BREVO_NUMERO_WHATSAPP"}
        return f"Le canal {canal} n'est pas configuré pour Brevo : {reglage[canal]} est obligatoire"

    @staticmethod
    def _appeler(chemin: str, corps: dict[str, object]) -> None:
        """POST JSON vers Brevo. La clé d'API ne figure jamais dans un message d'erreur ni dans les journaux."""
        requete = urllib.request.Request(
            URL_BREVO + chemin,
            data=json.dumps(corps).encode("utf-8"),
            headers={
                "api-key": settings.brevo_cle_api or "",
                "content-type": "application/json",
                "accept": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(requete, timeout=DELAI_BREVO_S):
                return
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                raise ErreurEnvoi("Brevo a refusé la clé d'API (BREVO_CLE_API) ou ses droits") from e
            raise ErreurEnvoi(f"Brevo a refusé l'envoi : {_raison_brevo(e)}") from e
        except (urllib.error.URLError, OSError) as e:
            raise ErreurEnvoi(f"Brevo est injoignable : {e}") from e


def _raison_brevo(erreur: urllib.error.HTTPError) -> str:
    """Raison donnée par Brevo (`{"code": ..., "message": ...}`), ou le code HTTP à défaut."""
    try:
        corps = json.loads(erreur.read().decode("utf-8"))
        return str(corps.get("message") or corps.get("code") or f"erreur {erreur.code}")
    except (ValueError, AttributeError, OSError):
        return f"erreur {erreur.code}"


def canaux_disponibles() -> list[str]:
    """Canaux que le fournisseur configuré sait envoyer ; vide si aucun n'est configuré."""
    reglage = settings.messagerie_fournisseur
    if reglage == "journal":
        return list(FournisseurJournal.canaux)
    if reglage == "smtp":
        return list(FournisseurSmtp.canaux)
    if reglage == "brevo":
        return list(FournisseurBrevo().canaux)
    return []


def fournisseur_pour(canal: str) -> Fournisseur:
    """Fournisseur configuré pour ce canal, ou `ErreurEnvoi` s'il n'y en a pas."""
    reglage = settings.messagerie_fournisseur
    if reglage == "journal":
        return FournisseurJournal()
    if reglage == "smtp" and canal == "email":
        return FournisseurSmtp()
    if reglage == "smtp":
        raise ErreurEnvoi(f"Aucun fournisseur de {canal} n'est configuré (SMTP ne gère que les mails)")
    if reglage == "brevo":
        return FournisseurBrevo()
    raise ErreurEnvoi(f"Aucun fournisseur de messagerie n'est configuré pour le canal {canal}")
