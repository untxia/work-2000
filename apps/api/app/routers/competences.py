"""Référentiel des compétences."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db

router = APIRouter(prefix="/competences", tags=["competences"])


class CompetenceCreate(BaseModel):
    nom: str
    description: Optional[str] = None


class CompetenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_competence: int
    nom: str
    description: Optional[str]


@router.get("/", response_model=list[CompetenceOut])
def lister_competences(
    skip: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200), db: Session = Depends(get_db)
):
    return db.query(m.Competence).order_by(m.Competence.nom).offset(skip).limit(limit).all()


@router.post("/", response_model=CompetenceOut, status_code=201)
def creer_competence(body: CompetenceCreate, db: Session = Depends(get_db)):
    if db.query(m.Competence).filter(m.Competence.nom == body.nom).first():
        raise HTTPException(status_code=409, detail="Cette compétence existe déjà")
    competence = m.Competence(nom=body.nom, description=body.description)
    db.add(competence)
    db.commit()
    return competence
