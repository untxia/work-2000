"""Candidats, leurs compétences et leurs interdictions (Phase 3).

La suppression est logique (`supprime_le`) : droit à l'oubli sans casser
l'historique des envois. Les données personnelles sont anonymisées.
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, EmailStr
from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.database import get_db
from app.recherche import filtrer_par_texte
from app.services.rgpd import anonymiser_candidat, enregistrer_contact
from app.valeurs import Canal

router = APIRouter(prefix="/candidats", tags=["candidats"])


class CandidatCreate(BaseModel):
    prenom: str
    nom: str
    email: EmailStr
    telephone: Optional[str] = None
    localisation: str
    statut_disponibilite: str = "indisponible"
    experience_annees: Optional[int] = None
    metier: Optional[str] = None
    titre_poste: Optional[str] = None
    code_rome: Optional[str] = None
    consentement_envoi: bool = False
    canal_prefere: Optional[Canal] = None


class CandidatUpdate(BaseModel):
    prenom: Optional[str] = None
    nom: Optional[str] = None
    telephone: Optional[str] = None
    localisation: Optional[str] = None
    statut_disponibilite: Optional[str] = None
    experience_annees: Optional[int] = None
    metier: Optional[str] = None
    titre_poste: Optional[str] = None
    code_rome: Optional[str] = None
    consentement_envoi: Optional[bool] = None
    canal_prefere: Optional[Canal] = None


class CandidatOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_candidat: int
    prenom: str
    nom: str
    email: str
    telephone: Optional[str]
    localisation: str
    statut_disponibilite: str
    experience_annees: Optional[int]
    metier: Optional[str]
    titre_poste: Optional[str]
    code_rome: Optional[str]
    consentement_envoi: bool
    canal_prefere: Optional[str]
    competences: list[int] = []


class InterdictionCreate(BaseModel):
    id_entreprise: int
    raison: Optional[str] = None


class InterdictionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_interdiction: int
    id_candidat: int
    id_entreprise: int
    raison: Optional[str]
    date_creation: datetime


def _out(c: m.Candidat) -> CandidatOut:
    champs = {k: getattr(c, k) for k in CandidatOut.model_fields if k != "competences"}
    return CandidatOut(**champs, competences=[cc.id_competence for cc in c.competences])


def _candidat(db: Session, id_candidat: int) -> m.Candidat:
    c = db.get(m.Candidat, id_candidat)
    if not c or c.supprime_le:
        raise HTTPException(status_code=404, detail="Candidat non trouvé")
    return c


@router.get("/", response_model=list[CandidatOut])
def lister_candidats(
    recherche: Optional[str] = Query(None, max_length=100, description="Nom, prénom, email, métier ou ville"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = db.query(m.Candidat).filter(m.Candidat.supprime_le.is_(None))
    q = filtrer_par_texte(
        q, recherche, m.Candidat.prenom, m.Candidat.nom, m.Candidat.email, m.Candidat.metier, m.Candidat.localisation
    )
    return [_out(c) for c in q.order_by(m.Candidat.id_candidat).offset(skip).limit(limit)]


@router.post("/", response_model=CandidatOut, status_code=201)
def creer_candidat(body: CandidatCreate, db: Session = Depends(get_db)):
    if db.query(m.Candidat).filter(m.Candidat.email == body.email).first():
        raise HTTPException(status_code=409, detail="Un candidat avec cet email existe déjà")
    c = m.Candidat(**body.model_dump())
    if body.consentement_envoi:
        c.date_consentement = heure.maintenant()
    db.add(c)
    db.commit()
    return _out(c)


@router.get("/{id_candidat}", response_model=CandidatOut)
def obtenir_candidat(id_candidat: int, db: Session = Depends(get_db)):
    return _out(_candidat(db, id_candidat))


@router.patch("/{id_candidat}", response_model=CandidatOut)
def modifier_candidat(id_candidat: int, body: CandidatUpdate, db: Session = Depends(get_db)):
    c = _candidat(db, id_candidat)
    champs = body.model_dump(exclude_unset=True)
    if champs.get("consentement_envoi") and not c.consentement_envoi:
        c.date_consentement = heure.maintenant()
        enregistrer_contact(c, c.date_consentement)
    for k, v in champs.items():
        setattr(c, k, v)
    db.commit()
    return _out(c)


@router.delete("/{id_candidat}", status_code=204)
def supprimer_candidat(id_candidat: int, db: Session = Depends(get_db)):
    """Suppression logique + anonymisation des données personnelles."""
    anonymiser_candidat(_candidat(db, id_candidat))
    db.commit()


@router.post("/{id_candidat}/competences/{id_competence}", status_code=201)
def ajouter_competence_candidat(id_candidat: int, id_competence: int, db: Session = Depends(get_db)):
    c = _candidat(db, id_candidat)
    if not db.get(m.Competence, id_competence):
        raise HTTPException(status_code=404, detail="Compétence non trouvée")
    if any(cc.id_competence == id_competence for cc in c.competences):
        raise HTTPException(status_code=409, detail="Compétence déjà liée au candidat")
    c.competences.append(m.CandidatCompetence(id_competence=id_competence))
    db.commit()
    return {"message": "Compétence ajoutée"}


@router.delete("/{id_candidat}/competences/{id_competence}", status_code=204)
def retirer_competence_candidat(id_candidat: int, id_competence: int, db: Session = Depends(get_db)):
    c = _candidat(db, id_candidat)
    lien = next((cc for cc in c.competences if cc.id_competence == id_competence), None)
    if not lien:
        raise HTTPException(status_code=404, detail="Compétence non liée à ce candidat")
    c.competences.remove(lien)
    db.commit()


@router.get("/{id_candidat}/interdictions", response_model=list[InterdictionOut])
def lister_interdictions(id_candidat: int, db: Session = Depends(get_db)):
    return _candidat(db, id_candidat).interdictions


@router.post("/{id_candidat}/interdictions", response_model=InterdictionOut, status_code=201)
def ajouter_interdiction(id_candidat: int, body: InterdictionCreate, db: Session = Depends(get_db)):
    c = _candidat(db, id_candidat)
    if not db.get(m.EntrepriseUtilisatrice, body.id_entreprise):
        raise HTTPException(status_code=404, detail="Entreprise non trouvée")
    if any(i.id_entreprise == body.id_entreprise for i in c.interdictions):
        raise HTTPException(status_code=409, detail="Interdiction déjà existante")
    inter = m.Interdiction(id_candidat=id_candidat, id_entreprise=body.id_entreprise, raison=body.raison)
    db.add(inter)
    db.commit()
    return inter


@router.delete("/{id_candidat}/interdictions/{id_interdiction}", status_code=204)
def retirer_interdiction(id_candidat: int, id_interdiction: int, db: Session = Depends(get_db)):
    _candidat(db, id_candidat)
    inter = db.get(m.Interdiction, id_interdiction)
    if not inter or inter.id_candidat != id_candidat:
        raise HTTPException(status_code=404, detail="Interdiction non trouvée")
    db.delete(inter)
    db.commit()
