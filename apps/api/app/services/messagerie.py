"""Messagerie : préparer un message, le faire valider d'un clic, puis l'envoyer.

Cycle d'un message : `a_valider` → `envoye`, `refuse` ou `echec`. Un message en échec peut
être renvoyé. L'envoi réel est délégué à un fournisseur (app/services/fournisseurs.py).

Règles :
- l'adresse est lue sur la fiche du destinataire au moment de l'envoi, jamais copiée ;
- un intérimaire sans consentement de contact ne reçoit rien, sauf la prévenance de suppression
  (obligation légale) ;
- quand un message lié à un envoi de profil part, l'envoi passe à « envoyé » ;
- quand une prévenance de suppression part, la prévenance est enregistrée (app/services/rgpd.py).
"""

from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.config import settings
from app.services import anonymat, fournisseurs, rgpd, templates
from app.services.fournisseurs import ErreurEnvoi

MODELE_PREVENANCE = "prevenance_suppression"


class DestinataireIntrouvable(LookupError):
    pass


class MessageNonModifiable(ValueError):
    pass


@dataclass
class Destinataire:
    """Coordonnées et préférences d'un destinataire, lues à la demande."""

    type: str
    id: int
    prenom: str | None
    nom: str
    email: str | None
    telephone: str | None
    canal_prefere: str | None
    contactable: bool  # consentement de contact, quand il existe

    @property
    def nom_complet(self) -> str:
        return f"{self.prenom} {self.nom}" if self.prenom else self.nom


def charger_destinataire(db: Session, type_: str, id_: int) -> Destinataire:
    if type_ == "candidat":
        c = db.get(m.Candidat, id_)
        if c and not c.supprime_le:
            return Destinataire("candidat", id_, c.prenom, c.nom, c.email, c.telephone, c.canal_prefere, True)
    elif type_ == "interimaire":
        i = db.get(m.Interimaire, id_)
        if i and not i.supprime_le:
            return Destinataire(
                "interimaire", id_, i.prenom, i.nom, i.email, i.telephone, i.canal_prefere,
                i.consentement_contact,
            )
    elif type_ == "entreprise":
        e = db.get(m.EntrepriseUtilisatrice, id_)
        if e:
            return Destinataire("entreprise", id_, None, e.nom, e.email_contact, None, e.canal_prefere, True)
    raise DestinataireIntrouvable(f"{type_} {id_} introuvable")


def variables_automatiques(d: Destinataire) -> dict[str, str]:
    """Variables de modèle connues d'avance : le nom du destinataire."""
    return {"nom": d.nom, **({"prenom": d.prenom} if d.prenom else {})}


def rendre_pour(texte: str | None, destinataire: Destinataire) -> str | None:
    """Remplit `{prenom}` et `{nom}` d'un texte de lot avec le destinataire ; le reste du texte est inchangé."""
    if texte is None:
        return None
    return texte.replace("{prenom}", destinataire.prenom or "").replace("{nom}", destinataire.nom)


def creer_lot(
    db: Session, *, contenu: str, objet: str | None, modele: str | None, id_mission: int | None
) -> m.LotMessage:
    """Crée le texte partagé d'un envoi groupé ; `{prenom}` et `{nom}` y restent à remplir par destinataire."""
    lot = m.LotMessage(contenu=contenu, objet=objet, modele=modele, id_mission=id_mission)
    db.add(lot)
    db.flush()
    return lot


def modifier_lot(
    db: Session, lot: m.LotMessage, *, contenu: str | None = None, objet: str | None = None, canal: str | None = None
) -> list[m.Message]:
    """Change le texte (et le canal) du lot : les messages pas encore partis sont réécrits pour chaque destinataire.

    Un message déjà envoyé ou refusé n'est pas touché : il garde le texte tel qu'il est parti.
    """
    if contenu is not None:
        lot.contenu = contenu
    if objet is not None:
        lot.objet = objet
    modifies = []
    for message in lot.messages:
        if message.statut not in ("a_valider", "echec"):
            continue
        try:
            destinataire = charger_destinataire(db, message.destinataire_type, message.destinataire_id)
        except DestinataireIntrouvable:
            continue
        message.contenu = rendre_pour(lot.contenu, destinataire) or ""
        message.objet = rendre_pour(lot.objet, destinataire)
        if canal is not None:
            message.canal = canal
        modifies.append(message)
    return modifies


def creer_message(
    db: Session,
    *,
    destinataire_type: str,
    destinataire_id: int,
    contenu: str,
    objet: str | None = None,
    canal: str | None = None,
    modele: str | None = None,
    id_envoi: int | None = None,
    id_mission: int | None = None,
    id_lot: int | None = None,
) -> m.Message:
    """Prépare un message à valider. Le canal par défaut est le canal habituel du destinataire, sinon le mail."""
    destinataire = charger_destinataire(db, destinataire_type, destinataire_id)
    message = m.Message(
        id_envoi=id_envoi,
        id_mission=id_mission,
        id_lot=id_lot,
        destinataire_type=destinataire_type,
        destinataire_id=destinataire_id,
        template_id=modele,
        canal=canal or destinataire.canal_prefere or "email",
        objet=objet,
        contenu=contenu,
    )
    db.add(message)
    db.flush()
    return message


def _adresse(destinataire: Destinataire, canal: str) -> str:
    adresse = destinataire.email if canal == "email" else destinataire.telephone
    if not adresse:
        manquant = "adresse mail" if canal == "email" else "numéro de téléphone"
        raise ErreurEnvoi(f"{destinataire.nom_complet} n'a pas de {manquant} pour le canal {canal}")
    return adresse


def _verifier_envoyable(message: m.Message, destinataire: Destinataire) -> None:
    if message.template_id != MODELE_PREVENANCE and not destinataire.contactable:
        raise ErreurEnvoi(f"{destinataire.nom_complet} n'a pas donné son consentement pour être contacté")
    _verifier_anonymat(message, destinataire)


def _verifier_anonymat(message: m.Message, destinataire: Destinataire) -> None:
    """Un profil proposé à une entreprise ne doit contenir aucune information qui identifie le candidat."""
    if destinataire.type != "entreprise" or message.envoi is None:
        return
    trouvees = anonymat.informations_personnelles(message.envoi.candidat, message.objet, message.contenu)
    if trouvees:
        raise ErreurEnvoi(
            f"Le message contient {', '.join(trouvees)} du candidat : un profil proposé à une entreprise doit "
            "rester anonyme. Retirez ces informations puis renvoyez."
        )


def valider(db: Session, message: m.Message) -> m.Message:
    """Clic de validation : envoie le message. Le résultat est enregistré, succès ou échec."""
    if message.statut not in ("a_valider", "echec"):
        raise MessageNonModifiable(f"Ce message est déjà « {message.statut} »")
    try:
        destinataire = charger_destinataire(db, message.destinataire_type, message.destinataire_id)
        _verifier_envoyable(message, destinataire)
        fournisseur = fournisseurs.fournisseur_pour(message.canal)
        fournisseur.envoyer(
            message.canal, _adresse(destinataire, message.canal), message.objet, message.contenu
        )
    except DestinataireIntrouvable:
        _echec(message, "Le destinataire n'existe plus")
    except ErreurEnvoi as e:
        _echec(message, str(e))
    else:
        message.statut = "envoye"
        message.erreur = None
        message.fournisseur = fournisseur.nom
        message.envoye_le = heure.maintenant()
        _apres_envoi(db, message)
    db.commit()
    return message


def _echec(message: m.Message, raison: str) -> None:
    message.statut = "echec"
    message.erreur = raison


def _apres_envoi(db: Session, message: m.Message) -> None:
    """Met à jour ce que l'envoi de ce message déclenche ailleurs."""
    if message.envoi and message.envoi.statut == "en_attente":
        message.envoi.statut = "envoye"
        message.envoi.log_rgpd = (message.envoi.log_rgpd or "") + (
            f"\n{message.envoye_le:%Y-%m-%dT%H:%M:%S} message envoyé par {message.canal}"
        )
    if message.template_id == MODELE_PREVENANCE and message.destinataire_type != "entreprise":
        try:
            rgpd.prevenir(db, message.destinataire_type, message.destinataire_id, message.envoye_le)
        except rgpd.PrevenanceImpossible:
            pass  # déjà prévenu ou plus concerné : le message est parti, rien à enregistrer


def refuser(db: Session, message: m.Message) -> m.Message:
    if message.statut != "a_valider":
        raise MessageNonModifiable(f"Ce message est déjà « {message.statut} »")
    message.statut = "refuse"
    db.commit()
    return message


def preparer_prevenance(db: Session, type_: str, id_: int, maintenant: datetime | None = None) -> m.Message:
    """Prépare le message de prévenance de suppression, à valider ; la prévenance est enregistrée à l'envoi.

    Refusé si la personne n'est pas à prévenir. Idempotent : un message déjà en attente est renvoyé.
    """
    maintenant = maintenant or heure.maintenant()
    a_prevenir, _ = rgpd.echeances(db, maintenant)
    echeance = next((e for e in a_prevenir if e.type == type_ and e.id == id_), None)
    if echeance is None:
        raise rgpd.PrevenanceImpossible("Cette personne n'est pas à prévenir : son dernier contact est trop récent.")

    en_attente = (
        db.query(m.Message)
        .filter(
            m.Message.template_id == MODELE_PREVENANCE,
            m.Message.destinataire_type == type_,
            m.Message.destinataire_id == id_,
            m.Message.statut.in_(("a_valider", "echec")),
        )
        .first()
    )
    if en_attente:
        return en_attente

    destinataire = charger_destinataire(db, type_, id_)
    suppression = max(echeance.suppression_possible_le, maintenant + timedelta(days=settings.rgpd_preavis_jours))
    valeurs = {
        **variables_automatiques(destinataire),
        "annees": round(settings.rgpd_retention_jours / 365),
        "date_suppression": f"{suppression:%d/%m/%Y}",
    }
    message = creer_message(
        db,
        destinataire_type=type_,
        destinataire_id=id_,
        contenu=templates.rendre(MODELE_PREVENANCE, **valeurs),
        objet=templates.rendre_objet(MODELE_PREVENANCE, **valeurs),
        modele=MODELE_PREVENANCE,
    )
    db.commit()
    return message
