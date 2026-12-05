"""Intérimaires, leurs pièces et leur planning.

RIB et numéro de sécurité sociale sont chiffrés en base et ne sont jamais renvoyés
en clair : l'API n'expose qu'une version masquée.
La suppression est logique et anonymise les données personnelles (droit à l'oubli).
"""

import logging
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from sqlalchemy.orm import Session

from app import models as m
from app import validation
from app.database import get_db
from app.recherche import filtrer_par_texte
from app.security import Acteur, exiger_gestionnaire
from app.services import dossier, espace
from app.services.rgpd import anonymiser_interimaire
from app.valeurs import Canal, TypeDocument, VerificationDocument

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/interimaires", tags=["interimaires"])



_verifier_rib = validation.rib_ou_erreur
_verifier_secu = validation.secu_ou_erreur


class InterimaireCreate(BaseModel):
    prenom: str
    nom: str
    email: EmailStr
    telephone: Optional[str] = None
    localisation: Optional[str] = None
    canal_prefere: Optional[Canal] = None
    consentement_contact: bool = False
    permis_conduire: Optional[str] = None
    rib: Optional[str] = None
    numero_secu: Optional[str] = None
    id_candidat: Optional[int] = None

    _rib = field_validator("rib")(_verifier_rib)
    _secu = field_validator("numero_secu")(_verifier_secu)


class InterimaireUpdate(BaseModel):
    prenom: Optional[str] = None
    nom: Optional[str] = None
    telephone: Optional[str] = None
    localisation: Optional[str] = None
    canal_prefere: Optional[Canal] = None
    consentement_contact: Optional[bool] = None
    permis_conduire: Optional[str] = None
    rib: Optional[str] = None
    numero_secu: Optional[str] = None

    _rib = field_validator("rib")(_verifier_rib)
    _secu = field_validator("numero_secu")(_verifier_secu)


class InterimaireOut(BaseModel):
    id_interimaire: int
    id_candidat: Optional[int]
    prenom: str
    nom: str
    email: str
    telephone: Optional[str]
    localisation: Optional[str]
    canal_prefere: Optional[str]
    consentement_contact: bool
    permis_conduire: Optional[str]
    rib_masque: Optional[str]
    numero_secu_masque: Optional[str]
    date_dernier_contact: datetime


class DocumentCreate(BaseModel):
    type_document: TypeDocument
    date_reception: Optional[datetime] = None
    date_expiration: Optional[datetime] = None
    commentaire: Optional[str] = None


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_document: int
    id_interimaire: int
    type_document: str
    date_reception: datetime
    date_expiration: Optional[datetime]
    commentaire: Optional[str]
    #: `verifie`, `a_verifier` (déposée par la personne, à contrôler) ou `refuse` (à redéposer).
    verification: str = "verifie"
    nom_fichier: Optional[str] = None
    taille: Optional[int] = None


class VerificationIn(BaseModel):
    verification: VerificationDocument
    #: Raison d'un refus, montrée à la personne pour qu'elle redépose la bonne pièce.
    commentaire: Optional[str] = Field(default=None, max_length=300)


class DossierOut(BaseModel):
    id_interimaire: int
    complet: bool
    donnees_manquantes: list[str]
    documents_manquants: list[str]
    documents_expires: list[str]
    documents_refuses: list[str] = []
    documents_a_verifier: list[str] = []


class PlanningItem(BaseModel):
    id_affectation: int
    id_mission: int
    entreprise: str
    metier: str
    localisation: str
    debut: datetime
    fin: datetime
    statut: str
    origine: str


def _out(i: m.Interimaire) -> InterimaireOut:
    return InterimaireOut(
        id_interimaire=i.id_interimaire,
        id_candidat=i.id_candidat,
        prenom=i.prenom,
        nom=i.nom,
        email=i.email,
        telephone=i.telephone,
        localisation=i.localisation,
        canal_prefere=i.canal_prefere,
        consentement_contact=i.consentement_contact,
        permis_conduire=i.permis_conduire,
        rib_masque=validation.masquer(i.rib),
        numero_secu_masque=validation.masquer(i.numero_secu),
        date_dernier_contact=i.date_dernier_contact,
    )


def trouver(db: Session, id_interimaire: int) -> m.Interimaire:
    i = db.get(m.Interimaire, id_interimaire)
    if not i or i.supprime_le:
        raise HTTPException(status_code=404, detail="Intérimaire non trouvé")
    return i


@router.get("/", response_model=list[InterimaireOut])
def lister_interimaires(
    recherche: Optional[str] = Query(None, max_length=100, description="Nom, prénom, email ou ville"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = db.query(m.Interimaire).filter(m.Interimaire.supprime_le.is_(None))
    q = filtrer_par_texte(
        q, recherche, m.Interimaire.prenom, m.Interimaire.nom, m.Interimaire.email, m.Interimaire.localisation
    )
    return [_out(i) for i in q.order_by(m.Interimaire.id_interimaire).offset(skip).limit(limit)]


@router.post("/", response_model=InterimaireOut, status_code=201)
def creer_interimaire(body: InterimaireCreate, db: Session = Depends(get_db)):
    if db.query(m.Interimaire).filter(m.Interimaire.email == body.email).first():
        raise HTTPException(status_code=409, detail="Un intérimaire avec cet email existe déjà")
    if body.id_candidat is not None:
        candidat = db.get(m.Candidat, body.id_candidat)
        if not candidat or candidat.supprime_le:
            raise HTTPException(status_code=404, detail="Candidat non trouvé")
        if db.query(m.Interimaire).filter(m.Interimaire.id_candidat == body.id_candidat).first():
            raise HTTPException(status_code=409, detail="Ce candidat est déjà lié à un intérimaire")
    i = m.Interimaire(**body.model_dump())
    if body.consentement_contact:
        i.date_consentement = datetime.now()
    db.add(i)
    db.commit()
    return _out(i)


@router.get("/{id_interimaire}", response_model=InterimaireOut)
def obtenir_interimaire(id_interimaire: int, db: Session = Depends(get_db)):
    return _out(trouver(db, id_interimaire))


@router.patch("/{id_interimaire}", response_model=InterimaireOut)
def modifier_interimaire(id_interimaire: int, body: InterimaireUpdate, db: Session = Depends(get_db)):
    i = trouver(db, id_interimaire)
    champs = body.model_dump(exclude_unset=True)
    if champs.get("consentement_contact") and not i.consentement_contact:
        i.date_consentement = datetime.now()
    for k, v in champs.items():
        setattr(i, k, v)
    db.commit()
    return _out(i)


@router.delete("/{id_interimaire}", status_code=204)
def supprimer_interimaire(id_interimaire: int, db: Session = Depends(get_db)):
    """Suppression logique + anonymisation ; le planning passé reste, sans identité.

    Refusée tant que la personne a une mission validée en cours ou à venir : l'annuler d'abord
    (Absence sur la mission), sinon le planning perdrait son intérimaire en cours de route.
    """
    i = trouver(db, id_interimaire)
    maintenant = datetime.now()
    a_venir = [a for a in i.affectations if a.statut == "valide" and a.fin >= maintenant]
    if a_venir:
        raise HTTPException(
            status_code=409,
            detail=f"{i.prenom} {i.nom} a {len(a_venir)} mission(s) validée(s) en cours ou à venir : "
            "annulez-les d'abord (Absence sur la mission)",
        )
    anonymiser_interimaire(i)
    db.commit()


@router.get("/{id_interimaire}/documents", response_model=list[DocumentOut])
def lister_documents(id_interimaire: int, db: Session = Depends(get_db)):
    return trouver(db, id_interimaire).documents


@router.post("/{id_interimaire}/documents", response_model=DocumentOut, status_code=201)
def ajouter_document(id_interimaire: int, body: DocumentCreate, db: Session = Depends(get_db)):
    i = trouver(db, id_interimaire)
    doc = m.DocumentInterimaire(
        id_interimaire=i.id_interimaire,
        type_document=body.type_document,
        date_reception=body.date_reception or datetime.now(),
        date_expiration=body.date_expiration,
        commentaire=body.commentaire,
    )
    db.add(doc)
    db.commit()
    return doc


def _document(db: Session, id_interimaire: int, id_document: int) -> m.DocumentInterimaire:
    trouver(db, id_interimaire)
    doc = db.get(m.DocumentInterimaire, id_document)
    if not doc or doc.id_interimaire != id_interimaire:
        raise HTTPException(status_code=404, detail="Document non trouvé")
    return doc


@router.get("/{id_interimaire}/documents/{id_document}/fichier")
def telecharger_document(
    id_interimaire: int, id_document: int, acteur: Acteur = Depends(exiger_gestionnaire), db: Session = Depends(get_db)
):
    """Fichier déposé par la personne, en téléchargement seulement (jamais affiché dans une page).

    Réservé aux administrateurs et recruteurs (pas aux comptes en lecture seule), et tracé : qui, quelle pièce, quand.
    """
    doc = _document(db, id_interimaire, id_document)
    if doc.contenu is None:
        raise HTTPException(status_code=404, detail="Aucun fichier pour ce document")
    logger.info("Pièce %s de l'intérimaire %s téléchargée par %s", id_document, id_interimaire, acteur.email)
    return espace.reponse_fichier(doc)


@router.patch("/{id_interimaire}/documents/{id_document}/verification", response_model=DocumentOut)
def verifier_document(id_interimaire: int, id_document: int, body: VerificationIn, db: Session = Depends(get_db)):
    """Contrôle d'une pièce déposée : la valider, ou la refuser avec la raison pour que la personne la redépose."""
    doc = _document(db, id_interimaire, id_document)
    if body.verification == "refuse" and not (body.commentaire or "").strip():
        raise HTTPException(status_code=422, detail="Indiquez pourquoi la pièce est refusée")
    doc.verification = body.verification
    if body.verification == "refuse":
        doc.commentaire = body.commentaire.strip()
    db.commit()
    return doc


@router.delete("/{id_interimaire}/documents/{id_document}", status_code=204)
def retirer_document(id_interimaire: int, id_document: int, db: Session = Depends(get_db)):
    trouver(db, id_interimaire)
    doc = db.get(m.DocumentInterimaire, id_document)
    if not doc or doc.id_interimaire != id_interimaire:
        raise HTTPException(status_code=404, detail="Document non trouvé")
    db.delete(doc)
    db.commit()


@router.get("/{id_interimaire}/dossier", response_model=DossierOut)
def verifier_dossier(id_interimaire: int, db: Session = Depends(get_db)):
    """Données et pièces manquantes ou expirées (alerte « pièce manquante »)."""
    i = trouver(db, id_interimaire)
    return DossierOut(id_interimaire=i.id_interimaire, **dossier.diagnostic(i))


@router.get("/{id_interimaire}/planning", response_model=list[PlanningItem])
def planning_interimaire(
    id_interimaire: int,
    du: Optional[datetime] = None,
    au: Optional[datetime] = None,
    db: Session = Depends(get_db),
):
    """Créneaux proposés ou validés, du plus proche au plus lointain."""
    i = trouver(db, id_interimaire)
    q = (
        db.query(m.Affectation)
        .filter(m.Affectation.id_interimaire == i.id_interimaire, m.Affectation.statut != "annule")
        .order_by(m.Affectation.debut)
    )
    if du:
        q = q.filter(m.Affectation.fin >= validation.naif(du))
    if au:
        q = q.filter(m.Affectation.debut <= validation.naif(au))
    return [
        PlanningItem(
            id_affectation=a.id_affectation,
            id_mission=a.id_mission,
            entreprise=a.mission.entreprise.nom,
            metier=a.mission.metier,
            localisation=a.mission.localisation,
            debut=a.debut,
            fin=a.fin,
            statut=a.statut,
            origine=a.origine,
        )
        for a in q
    ]
