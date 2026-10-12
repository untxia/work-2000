"""Entreprises utilisatrices (clientes) — Phase 4."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, EmailStr
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db
from app.recherche import filtrer_par_texte
from app.valeurs import Canal

router = APIRouter(prefix="/entreprises-utilisatrices", tags=["entreprises"])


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
