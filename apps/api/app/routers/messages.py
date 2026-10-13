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
from app.services import agent, messagerie, templates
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
    destinataires: list[DestinataireIn] = Field(min_length=1, max_length=200)
    modele: Optional[str] = None
    variables: dict[str, str] = {}
    contenu: Optional[str] = None
    objet: Optional[str] = None
    canal: Optional[Canal] = None
    #: Mission annoncée : ses informations remplissent les variables du modèle et le message lui est rattaché.
    id_mission: Optional[int] = None
    #: Envoyer tout de suite (le clic de l'utilisateur sur « Envoyer » vaut validation) au lieu de laisser
    #: les messages dans la file « à valider ».
    valider: bool = False


class MessageUpdate(BaseModel):
    contenu: Optional[str] = None
    objet: Optional[str] = None
    canal: Optional[Canal] = None


class ApercuOut(BaseModel):
    #: Nombre de messages qui seraient préparés.
    nombre: int
    #: Premier message tel qu'il serait envoyé (les suivants ne changent que le nom et le prénom).
    destinataire_nom: str
    canal: str
    objet: Optional[str]
    contenu: str
    #: Destinataires qui ne recevront rien, avec la raison (par exemple consentement absent).
    non_contactables: list[str]


class SuggestionOut(BaseModel):
    type: TypeDestinataire
    id: int
    nom: str
    raisons: list[str]
    contactable: bool


class LotIn(BaseModel):
    ids: list[int] = Field(min_length=1)


class LotUpdate(BaseModel):
    contenu: Optional[str] = None
    objet: Optional[str] = None
    canal: Optional[Canal] = None


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_message: int
    id_envoi: Optional[int]
    #: Envoi groupé : les messages d'un même lot partagent leur texte (voir `PATCH /messages/lots/{id}`).
    id_lot: Optional[int] = None
    #: Texte partagé du lot, avec `{prenom}` et `{nom}` à remplir pour chaque destinataire.
    lot_contenu: Optional[str] = None
    lot_objet: Optional[str] = None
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
    #: Date de la réponse, marquée à la main (aucun canal entrant n'est branché).
    reponse_le: Optional[datetime] = None


def _out(db: Session, message: m.Message) -> MessageOut:
    sortie = MessageOut.model_validate(message)
    if message.lot is not None:
        sortie.lot_contenu, sortie.lot_objet = message.lot.contenu, message.lot.objet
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


def _mission_annoncee(db: Session, id_mission: Optional[int]) -> Optional[m.Mission]:
    if id_mission is None:
        return None
    mission = db.get(m.Mission, id_mission)
    if not mission:
        raise HTTPException(status_code=404, detail="Mission non trouvée")
    return mission


def _verifier_demande(body: MessageCreate) -> None:
    if body.modele is None and not body.contenu:
        raise HTTPException(status_code=422, detail="Choisissez un modèle ou saisissez le message")
    if body.modele is not None and body.modele not in templates.MODELES:
        raise HTTPException(status_code=422, detail=f"Modèle inconnu : {body.modele}")


def _destinataires_uniques(db: Session, body: MessageCreate) -> list[messagerie.Destinataire]:
    """Destinataires de la demande, sans doublon, chargés ; 404 si l'un d'eux n'existe plus."""
    vus: set[tuple[str, int]] = set()
    resultat = []
    for dest in body.destinataires:
        if (dest.type, dest.id) in vus:
            continue
        vus.add((dest.type, dest.id))
        try:
            resultat.append(messagerie.charger_destinataire(db, dest.type, dest.id))
        except messagerie.DestinataireIntrouvable as e:
            raise HTTPException(status_code=404, detail=f"Destinataire non trouvé : {dest.type} {dest.id}") from e
    return resultat


def _rediger(
    body: MessageCreate, destinataire: messagerie.Destinataire, mission: Optional[m.Mission]
) -> tuple[str, Optional[str]]:
    """Contenu et objet du message pour ce destinataire."""
    if not body.modele:
        return body.contenu or "", body.objet
    de_la_mission = agent.valeurs_mission(mission) if mission else {}
    valeurs = {**de_la_mission, **body.variables, **messagerie.variables_automatiques(destinataire)}
    manquantes = sorted(set(templates.variables(body.modele)) - valeurs.keys())
    if manquantes:
        raise HTTPException(status_code=422, detail=f"Variables manquantes pour ce modèle : {', '.join(manquantes)}")
    return templates.rendre(body.modele, **valeurs), body.objet or templates.rendre_objet(body.modele, **valeurs)


@router.post("/", response_model=list[MessageOut], status_code=201)
def preparer_messages(body: MessageCreate, db: Session = Depends(get_db)):
    """Prépare un message par destinataire ; avec `valider`, les envoie aussitôt.

    Un modèle ou un texte libre est exigé. Chaque envoi est indépendant : un échec (consentement absent,
    adresse manquante) est enregistré avec sa raison et n'arrête pas les autres.
    """
    _verifier_demande(body)
    mission = _mission_annoncee(db, body.id_mission)
    destinataires = _destinataires_uniques(db, body)

    # Plusieurs destinataires : un lot (texte partagé, `{prenom}` et `{nom}` remplis pour chacun).
    lot = None
    if len(destinataires) > 1:
        modele_lot = messagerie.Destinataire("lot", 0, "{prenom}", "{nom}", None, None, None, True)
        contenu_lot, objet_lot = _rediger(body, modele_lot, mission)
        lot = messagerie.creer_lot(
            db, contenu=contenu_lot, objet=objet_lot, modele=body.modele, id_mission=body.id_mission
        )

    messages = []
    for destinataire in destinataires:
        if lot is not None:
            contenu = messagerie.rendre_pour(lot.contenu, destinataire) or ""
            objet = messagerie.rendre_pour(lot.objet, destinataire)
        else:
            contenu, objet = _rediger(body, destinataire, mission)
        messages.append(
            messagerie.creer_message(
                db, destinataire_type=destinataire.type, destinataire_id=destinataire.id, contenu=contenu,
                objet=objet, canal=body.canal, modele=body.modele, id_mission=body.id_mission,
                id_lot=lot.id_lot if lot else None,
            )
        )
    db.commit()
    if body.valider:
        messages = [messagerie.valider(db, x) for x in messages]
    return [_out(db, x) for x in messages]


@router.post("/apercu", response_model=ApercuOut)
def apercu(body: MessageCreate, db: Session = Depends(get_db)):
    """Montre le message du premier destinataire et signale ceux qui ne recevront rien. N'écrit rien."""
    _verifier_demande(body)
    mission = _mission_annoncee(db, body.id_mission)
    destinataires = _destinataires_uniques(db, body)
    premier = destinataires[0]
    contenu, objet = _rediger(body, premier, mission)
    return ApercuOut(
        nombre=len(destinataires),
        destinataire_nom=premier.nom_complet,
        canal=body.canal or premier.canal_prefere or "email",
        objet=objet,
        contenu=contenu,
        non_contactables=[
            d.nom_complet for d in destinataires
            if not d.contactable and body.modele != messagerie.MODELE_PREVENANCE
        ],
    )


@router.get("/suggestions", response_model=list[SuggestionOut])
def suggerer(
    id_mission: int = Query(..., description="Mission à annoncer"),
    nombre: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """L'agent suggère à qui annoncer la mission (les mieux classés d'abord). C'est une proposition : à relire."""
    mission = _mission_annoncee(db, id_mission)
    return [
        SuggestionOut(
            type="interimaire",
            id=c.interimaire.id_interimaire,
            nom=f"{c.interimaire.prenom} {c.interimaire.nom}",
            raisons=c.raisons,
            contactable=c.interimaire.consentement_contact,
        )
        for c in agent.suggerer_destinataires(db, mission, nombre)
    ]


@router.patch("/lots/{id_lot}", response_model=list[MessageOut])
def modifier_lot(id_lot: int, body: LotUpdate, db: Session = Depends(get_db)):
    """Retouche le texte, l'objet ou le canal d'un envoi groupé : tous les messages pas encore partis suivent."""
    lot = db.get(m.LotMessage, id_lot)
    if not lot:
        raise HTTPException(status_code=404, detail="Envoi groupé non trouvé")
    messagerie.modifier_lot(db, lot, **body.model_dump(exclude_unset=True))
    db.commit()
    return [_out(db, x) for x in sorted(lot.messages, key=lambda x: x.id_message)]


@router.post("/refuser-lot", response_model=list[MessageOut])
def refuser_lot(body: LotIn, db: Session = Depends(get_db)):
    """Refuse plusieurs messages d'un coup (ceux qui sont déjà traités sont renvoyés tels quels)."""
    resultats = []
    for id_message in body.ids:
        message = db.get(m.Message, id_message)
        if message is None:
            continue
        try:
            resultats.append(_out(db, messagerie.refuser(db, message)))
        except messagerie.MessageNonModifiable:
            resultats.append(_out(db, message))
    return resultats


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


@router.post("/{id_message}/reponse", response_model=MessageOut)
def marquer_reponse(id_message: int, recue: bool = True, db: Session = Depends(get_db)):
    """Marque (ou démarque, avec `recue=false`) la réponse du destinataire à un message envoyé.

    Saisie manuelle : Vyra n'a pas de canal entrant. Sert à repérer qui relancer.
    """
    message = _message(db, id_message)
    if message.statut != "envoye":
        raise HTTPException(status_code=409, detail="Seul un message envoyé peut recevoir une réponse")
    message.reponse_le = datetime.now() if recue else None
    db.commit()
    return _out(db, message)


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


