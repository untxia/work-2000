"""Envoi de messages.

Aucun fournisseur (SMTP, Twilio, WhatsApp) n'est branché : le message est
enregistré en base avec le statut « en_attente » et c'est tout. Pour brancher un
fournisseur, implémenter `transmettre` et passer le statut à « envoye ».
"""

from sqlalchemy.orm import Session

from app import models as m


def transmettre(message: m.Message) -> bool:
    """Transmet un message au fournisseur du canal. Renvoie False tant qu'aucun n'est configuré."""
    return False


def enregistrer_message(
    db: Session, envoi: m.EnvoiProfil, canal: str, contenu: str, template_id: str | None = None
) -> m.Message:
    message = m.Message(
        id_envoi=envoi.id_envoi, canal=canal, contenu=contenu, template_id=template_id
    )
    db.add(message)
    if transmettre(message):
        message.statut = "envoye"
    return message
