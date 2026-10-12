"""Messages à valider puis à envoyer (job board de messagerie du schéma fonctionnel).

Le message est préparé (pré-rempli depuis un modèle), les destinataires et le canal sont
choisis, puis un clic de validation déclenche l'envoi. Règles : app/services/messagerie.py.
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app import models as m
from app.config import settings
from app.database import get_db
from app.services import messagerie, templates
from app.valeurs import CANAUX, Canal, StatutMessage, TypeDestinataire

router = APIRouter(prefix="/messages", tags=["messages"])

# Variables remplies automatiquement avec le destinataire : l'utilisateur ne les saisit pas.
VARIABLES_AUTOMATIQUES = {"nom", "prenom"}


class ModeleOut(BaseModel):
    id: str
    libelle: str
    #: Variables à fournir à la création (hors nom et prénom du destinataire).
    variables: list[str]


class DestinataireIn(BaseModel):
    type: TypeDestinataire
    id: int


class MessageCreate(BaseModel):
    destinataires: list[DestinataireIn] = Field(min_length=1)
    modele: Optional[str] = None
    variables: dict[str, str] = {}
    contenu: Optional[str] = None
    objet: Optional[str] = None
    canal: Optional[Canal] = None


class MessageUpdate(BaseModel):
    contenu: Optional[str] = None
    objet: Optional[str] = None
    canal: Optional[Canal] = None


class LotIn(BaseModel):
    ids: list[int] = Field(min_length=1)


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_message: int
    id_envoi: Optional[int]
    destinataire_type: str
    destinataire_id: int
    destinataire_nom: str = ""
    template_id: Optional[str]
    canal: str
    objet: Optional[str]
    contenu: str
    statut: str
    erreur: Optional[str]
    fournisseur: Optional[str]
    cree_le: datetime
    envoye_le: Optional[datetime]


def _out(db: Session, message: m.Message) -> MessageOut:
    sortie = MessageOut.model_validate(message)
    try:
        sortie.destinataire_nom = messagerie.charger_destinataire(
            db, message.destinataire_type, message.destinataire_id
        ).nom_complet
    except messagerie.DestinataireIntrouvable:
        sortie.destinataire_nom = "Destinataire supprimé"
    return sortie


def _message(db: Session, id_message: int) -> m.Message:
    message = db.get(m.Message, id_message)
    if not message:
        raise HTTPException(status_code=404, detail="Message non trouvé")
    return message


def _agir(db: Session, id_message: int, action) -> MessageOut:
    message = _message(db, id_message)
    try:
        return _out(db, action(db, message))
    except messagerie.MessageNonModifiable as e:
        raise HTTPException(status_code=409, detail=str(e)) from e


class ConfigurationOut(BaseModel):
    fournisseur: str
    #: Canaux que le fournisseur configuré sait envoyer ; vide si aucun n'est configuré.
    canaux: list[str]


@router.get("/configuration", response_model=ConfigurationOut)
def configuration():
    """Fournisseur d'envoi actif : indique si valider un message enverra vraiment, simulera ou échouera."""
    reglage = settings.messagerie_fournisseur
    if reglage == "smtp":
        canaux = ["email"]
    elif reglage == "journal":
        canaux = list(CANAUX)
    else:
        canaux = []
    return ConfigurationOut(fournisseur=reglage, canaux=canaux)


@router.get("/modeles", response_model=list[ModeleOut])
def lister_modeles():
    return [
        ModeleOut(
            id=identifiant,
            libelle=modele.libelle,
            variables=[v for v in templates.variables(identifiant) if v not in VARIABLES_AUTOMATIQUES],
        )
        for identifiant, modele in templates.MODELES.items()
    ]


@router.get("/", response_model=list[MessageOut])
def lister_messages(
    statut: Optional[StatutMessage] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = db.query(m.Message)
    if statut:
        q = q.filter(m.Message.statut == statut)
    return [_out(db, x) for x in q.order_by(m.Message.id_message.desc()).offset(skip).limit(limit)]


@router.post("/", response_model=list[MessageOut], status_code=201)
def preparer_messages(body: MessageCreate, db: Session = Depends(get_db)):
    """Prépare un message par destinataire, à valider. Un modèle ou un texte libre est exigé."""
    if body.modele is None and not body.contenu:
        raise HTTPException(status_code=422, detail="Choisissez un modèle ou saisissez le message")
    if body.modele is not None and body.modele not in templates.MODELES:
        raise HTTPException(status_code=422, detail=f"Modèle inconnu : {body.modele}")

    messages = []
    for dest in body.destinataires:
        try:
            destinataire = messagerie.charger_destinataire(db, dest.type, dest.id)
        except messagerie.DestinataireIntrouvable as e:
            raise HTTPException(status_code=404, detail=f"Destinataire non trouvé : {dest.type} {dest.id}") from e

        if body.modele:
            valeurs = {**body.variables, **messagerie.variables_automatiques(destinataire)}
            requises = set(templates.variables(body.modele))
            manquantes = sorted(requises - valeurs.keys())
            if manquantes:
                raise HTTPException(
                    status_code=422, detail=f"Variables manquantes pour ce modèle : {', '.join(manquantes)}"
                )
            contenu = templates.rendre(body.modele, **valeurs)
            objet = body.objet or templates.rendre_objet(body.modele, **valeurs)
        else:
            contenu, objet = body.contenu or "", body.objet

        messages.append(
            messagerie.creer_message(
                db, destinataire_type=dest.type, destinataire_id=dest.id, contenu=contenu,
                objet=objet, canal=body.canal, modele=body.modele,
            )
        )
    db.commit()
    return [_out(db, x) for x in messages]


@router.get("/{id_message}", response_model=MessageOut)
def obtenir_message(id_message: int, db: Session = Depends(get_db)):
    return _out(db, _message(db, id_message))


@router.patch("/{id_message}", response_model=MessageOut)
def modifier_message(id_message: int, body: MessageUpdate, db: Session = Depends(get_db)):
    """Retouche un message avant validation (texte, objet, canal)."""
    message = _message(db, id_message)
    if message.statut not in ("a_valider", "echec"):
        raise HTTPException(status_code=409, detail=f"Ce message est déjà « {message.statut} »")
    for champ, valeur in body.model_dump(exclude_unset=True).items():
        if valeur is not None:
            setattr(message, champ, valeur)
    db.commit()
    return _out(db, message)


@router.post("/{id_message}/valider", response_model=MessageOut)
def valider_message(id_message: int, db: Session = Depends(get_db)):
    """Clic de validation : envoie le message. Un échec est enregistré avec sa raison (statut `echec`)."""
    return _agir(db, id_message, messagerie.valider)


@router.post("/{id_message}/refuser", response_model=MessageOut)
def refuser_message(id_message: int, db: Session = Depends(get_db)):
    return _agir(db, id_message, messagerie.refuser)


@router.post("/valider-lot", response_model=list[MessageOut])
def valider_lot(body: LotIn, db: Session = Depends(get_db)):
    """Valide plusieurs messages d'un clic. Chaque résultat est indépendant : un échec n'arrête pas les autres."""
    resultats = []
    for id_message in body.ids:
        message = db.get(m.Message, id_message)
        if message is None:
            continue
        try:
            resultats.append(_out(db, messagerie.valider(db, message)))
        except messagerie.MessageNonModifiable:
            resultats.append(_out(db, message))  # déjà traité : renvoyé tel quel
    return resultats


