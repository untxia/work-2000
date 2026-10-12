"""Fournisseurs d'envoi de messages (mail, SMS, WhatsApp).

Un fournisseur sait envoyer un message sur certains canaux ; il lève `ErreurEnvoi` s'il échoue.
Le réglage `MESSAGERIE_FOURNISSEUR` choisit celui utilisé :

- `aucun`   : rien n'est configuré, tout envoi échoue avec un message clair (défaut) ;
- `journal` : simulation, le message est écrit dans les journaux et rien ne part (développement) ;
- `smtp`    : vrais mails via SMTP (SMTP_HOTE, SMTP_PORT, SMTP_UTILISATEUR, SMTP_MOT_DE_PASSE,
              SMTP_EXPEDITEUR). SMS et WhatsApp ne sont pas pris en charge.

Pour brancher un fournisseur de SMS ou de WhatsApp : écrire une classe avec `nom`, `canaux` et
`envoyer`, puis l'ajouter dans `fournisseur_pour`.
"""

import logging
import smtplib
from email.message import EmailMessage
from typing import Protocol

from app.config import settings

logger = logging.getLogger(__name__)


class ErreurEnvoi(Exception):
    """L'envoi a échoué ; le message est destiné à l'utilisateur."""


class Fournisseur(Protocol):
    nom: str
    canaux: tuple[str, ...]

    def envoyer(self, canal: str, adresse: str, objet: str | None, contenu: str) -> None: ...


class FournisseurJournal:
    """Simulation : écrit le message dans les journaux. Rien n'est réellement envoyé."""

    nom = "journal"
    canaux = ("email", "sms", "whatsapp")

    def envoyer(self, canal: str, adresse: str, objet: str | None, contenu: str) -> None:
        logger.info("[SIMULATION] %s vers %s | %s | %s", canal, adresse, objet or "(sans objet)", contenu)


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
        courrier["Subject"] = objet or "Work 2000"
        courrier.set_content(contenu)
        try:
            with smtplib.SMTP(settings.smtp_hote, settings.smtp_port, timeout=15) as serveur:
                serveur.starttls()
                if settings.smtp_utilisateur and settings.smtp_mot_de_passe:
                    serveur.login(settings.smtp_utilisateur, settings.smtp_mot_de_passe)
                serveur.send_message(courrier)
        except (smtplib.SMTPException, OSError) as e:
            raise ErreurEnvoi(f"Envoi du mail impossible : {e}") from e


def fournisseur_pour(canal: str) -> Fournisseur:
    """Fournisseur configuré pour ce canal, ou `ErreurEnvoi` s'il n'y en a pas."""
    reglage = settings.messagerie_fournisseur
    if reglage == "journal":
        return FournisseurJournal()
    if reglage == "smtp" and canal == "email":
        return FournisseurSmtp()
    if reglage == "smtp":
        raise ErreurEnvoi(f"Aucun fournisseur de {canal} n'est configuré (SMTP ne gère que les mails)")
    raise ErreurEnvoi(f"Aucun fournisseur de messagerie n'est configuré pour le canal {canal}")
