"""Entreprises utilisatrices (clientes) — Phase 4."""

import logging
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, EmailStr
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db
from app.recherche import filtrer_par_texte
from app.security import Acteur, exiger_gestionnaire
from app.services import fournisseurs, portail
from app.valeurs import Canal

router = APIRouter(prefix="/entreprises-utilisatrices", tags=["entreprises"])
logger = logging.getLogger(__name__)


class EntrepriseCreate(BaseModel):
    nom: str
    secteur: Optional[str] = None
    localisation: Optional[str] = None
    adresse: Optional[str] = None
    email_contact: EmailStr
    accepte_profils: bool = True
    canal_prefere: Optional[Canal] = None


class EntrepriseUpdate(BaseModel):
    nom: Optional[str] = None
    secteur: Optional[str] = None
    localisation: Optional[str] = None
    adresse: Optional[str] = None
    email_contact: Optional[EmailStr] = None
    accepte_profils: Optional[bool] = None
    canal_prefere: Optional[Canal] = None


class RefusBody(BaseModel):
    motif: Optional[str] = None


class EntrepriseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_entreprise: int
    nom: str
    secteur: Optional[str]
    localisation: Optional[str]
    adresse: Optional[str]
    email_contact: str
    accepte_profils: bool
    motif_refus: Optional[str]
    canal_prefere: Optional[str]


def _entreprise(db: Session, id_entreprise: int) -> m.EntrepriseUtilisatrice:
    e = db.get(m.EntrepriseUtilisatrice, id_entreprise)
    if not e:
        raise HTTPException(status_code=404, detail="Entreprise non trouvée")
    return e


@router.get("/", response_model=list[EntrepriseOut])
def lister_entreprises(
    recherche: Optional[str] = Query(None, max_length=100, description="Nom, secteur, ville ou email"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = db.query(m.EntrepriseUtilisatrice)
    q = filtrer_par_texte(
        q,
        recherche,
        m.EntrepriseUtilisatrice.nom,
        m.EntrepriseUtilisatrice.secteur,
        m.EntrepriseUtilisatrice.localisation,
        m.EntrepriseUtilisatrice.email_contact,
    )
    q = q.order_by(m.EntrepriseUtilisatrice.id_entreprise)
    return q.offset(skip).limit(limit).all()


@router.post("/", response_model=EntrepriseOut, status_code=201)
def creer_entreprise(body: EntrepriseCreate, db: Session = Depends(get_db)):
    e = m.EntrepriseUtilisatrice(**body.model_dump())
    db.add(e)
    db.commit()
    return e


@router.get("/{id_entreprise}", response_model=EntrepriseOut)
def obtenir_entreprise(id_entreprise: int, db: Session = Depends(get_db)):
    return _entreprise(db, id_entreprise)


@router.patch("/{id_entreprise}", response_model=EntrepriseOut)
def modifier_entreprise(id_entreprise: int, body: EntrepriseUpdate, db: Session = Depends(get_db)):
    e = _entreprise(db, id_entreprise)
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(e, k, v)
    db.commit()
    return e


@router.post("/{id_entreprise}/refuser", response_model=EntrepriseOut)
def refuser_profils(id_entreprise: int, body: RefusBody, db: Session = Depends(get_db)):
    """Marque l'entreprise comme refusant les profils : tout envoi sera bloqué."""
    e = _entreprise(db, id_entreprise)
    e.accepte_profils = False
    e.motif_refus = body.motif
    db.commit()
    return e


class AccesIn(BaseModel):
    libelle: Optional[str] = None
    #: Envoie le lien par mail à l'adresse de contact de l'entreprise.
    envoyer: bool = False


class AccesOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_acces: int
    libelle: Optional[str]
    cree_le: datetime
    expire_le: datetime
    revoque_le: Optional[datetime]
    dernier_acces: Optional[datetime]


class AccesCree(AccesOut):
    #: Lien complet du portail : montré une seule fois (seule son empreinte est conservée).
    lien: str
    envoye: bool


def _acces(db: Session, id_entreprise: int, id_acces: int) -> m.AccesEntreprise:
    acces = db.get(m.AccesEntreprise, id_acces)
    if acces is None or acces.id_entreprise != id_entreprise:
        raise HTTPException(status_code=404, detail="Accès non trouvé")
    return acces


@router.get("/{id_entreprise}/acces", response_model=list[AccesOut])
def lister_les_acces(id_entreprise: int, db: Session = Depends(get_db)):
    """Les liens du portail de l'entreprise (actifs, expirés ou révoqués), du plus récent au plus ancien."""
    _entreprise(db, id_entreprise)
    return (
        db.query(m.AccesEntreprise)
        .filter(m.AccesEntreprise.id_entreprise == id_entreprise)
        .order_by(m.AccesEntreprise.id_acces.desc())
        .all()
    )


@router.post("/{id_entreprise}/acces", response_model=AccesCree, status_code=201)
def creer_un_acces(
    id_entreprise: int,
    body: AccesIn,
    db: Session = Depends(get_db),
    _: Acteur = Depends(exiger_gestionnaire),
):
    """Crée un lien d'accès au portail (besoins, validation des heures) ; le lien n'est montré qu'ici."""
    entreprise = _entreprise(db, id_entreprise)
    acces, lien = portail.creer_acces(db, entreprise, body.libelle)
    db.commit()
    envoye = False
    if body.envoyer:
        texte = (
            f"Bonjour,\n\nVoici votre accès au portail Vyra de l'agence : vous y indiquez vos besoins en "
            f"intérimaires et vous validez les heures effectuées.\n\n{lien}\n\n"
            f"Ce lien est personnel et valable {portail.VALIDITE_JOURS} jours : ne le transférez pas."
        )
        try:
            fournisseurs.fournisseur_pour("email").envoyer(
                "email", entreprise.email_contact, "Votre accès au portail Vyra", texte
            )
            envoye = True
        except fournisseurs.ErreurEnvoi as e:
            logger.warning("Accès au portail : le mail n'a pas pu partir (%s)", e)
    return AccesCree(**AccesOut.model_validate(acces).model_dump(), lien=lien, envoye=envoye)


@router.post("/{id_entreprise}/acces/{id_acces}/revoquer", response_model=AccesOut)
def revoquer_un_acces(
    id_entreprise: int,
    id_acces: int,
    db: Session = Depends(get_db),
    _: Acteur = Depends(exiger_gestionnaire),
):
    acces = _acces(db, id_entreprise, id_acces)
    portail.revoquer(acces)
    db.commit()
    return acces
