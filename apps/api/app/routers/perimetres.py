"""Périmètres de recherche : critères d'une mission à pourvoir, matching et scores.

Un périmètre décrit ce que l'on cherche (métier, ROME, lieu, rayon, expérience)
et les compétences, obligatoires ou non. Le scoring lui-même est dans
app/matching_ia.py.
"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from app import matching_ia
from app import models as m
from app.database import get_db

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/perimetres", tags=["perimetres"])


class PerimetreCompetenceSchema(BaseModel):
    """Compétence liée à un périmètre."""

    model_config = ConfigDict(from_attributes=True)
    id_competence: int
    obligatoire: bool = False


class PerimetreCreateSchema(BaseModel):
    metier: Optional[str] = None
    code_rome: Optional[str] = None
    localisation: str
    rayon_km: Optional[int] = None
    experience_min: Optional[int] = None
    experience_max: Optional[int] = None
    description: Optional[str] = None


class PerimetreUpdateSchema(BaseModel):
    """Champs modifiables ; un champ absent ou à null reste inchangé."""

    metier: Optional[str] = None
    code_rome: Optional[str] = None
    localisation: Optional[str] = None
    rayon_km: Optional[int] = None
    experience_min: Optional[int] = None
    experience_max: Optional[int] = None
    description: Optional[str] = None


class PerimetreResponseSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_perimetre: int
    metier: Optional[str]
    code_rome: Optional[str]
    localisation: str
    rayon_km: Optional[int]
    experience_min: Optional[int]
    experience_max: Optional[int]
    description: Optional[str]
    competences: list[PerimetreCompetenceSchema] = []


class CandidatMatchSchema(BaseModel):
    """Candidat avec son score et le détail par critère (voir matching_ia)."""

    id_candidat: int
    prenom: str
    nom: str
    titre_poste: Optional[str]
    localisation: Optional[str]
    statut_disponibilite: str
    score: float
    criteres: dict


def _perimetre(db: Session, id_perimetre: int) -> m.PerimetreRecherche:
    perimetre = db.get(m.PerimetreRecherche, id_perimetre)
    if not perimetre:
        raise HTTPException(status_code=404, detail="Périmètre non trouvé")
    return perimetre


@router.get("/", response_model=list[PerimetreResponseSchema])
def lister_perimetres(
    skip: int = Query(0, ge=0), limit: int = Query(10, ge=1, le=100), db: Session = Depends(get_db)
):
    return db.query(m.PerimetreRecherche).offset(skip).limit(limit).all()


@router.post("/", response_model=PerimetreResponseSchema, status_code=201)
def creer_perimetre(body: PerimetreCreateSchema, db: Session = Depends(get_db)):
    perimetre = m.PerimetreRecherche(**body.model_dump())
    db.add(perimetre)
    db.commit()
    db.refresh(perimetre)
    return perimetre


@router.get("/{id_perimetre}", response_model=PerimetreResponseSchema)
def obtenir_perimetre(id_perimetre: int, db: Session = Depends(get_db)):
    return _perimetre(db, id_perimetre)


@router.patch("/{id_perimetre}", response_model=PerimetreResponseSchema)
def mettre_a_jour_perimetre(id_perimetre: int, body: PerimetreUpdateSchema, db: Session = Depends(get_db)):
    perimetre = _perimetre(db, id_perimetre)
    for champ, valeur in body.model_dump(exclude_none=True).items():
        setattr(perimetre, champ, valeur)
    db.commit()
    db.refresh(perimetre)
    return perimetre


@router.delete("/{id_perimetre}", status_code=204)
def supprimer_perimetre(id_perimetre: int, db: Session = Depends(get_db)):
    """Supprime le périmètre, ses compétences et ses scores ; les envois gardent leur trace."""
    db.delete(_perimetre(db, id_perimetre))
    db.commit()


@router.post("/{id_perimetre}/competences", status_code=201)
def ajouter_competence(id_perimetre: int, body: PerimetreCompetenceSchema, db: Session = Depends(get_db)):
    """Lie une compétence, obligatoire ou souhaitée, au périmètre."""
    _perimetre(db, id_perimetre)
    if not db.get(m.Competence, body.id_competence):
        raise HTTPException(status_code=404, detail="Compétence non trouvée")
    if db.get(m.PerimetreCompetence, (id_perimetre, body.id_competence)):
        raise HTTPException(status_code=409, detail="Cette compétence est déjà liée au périmètre")

    db.add(
        m.PerimetreCompetence(
            id_perimetre=id_perimetre, id_competence=body.id_competence, obligatoire=body.obligatoire
        )
    )
    db.commit()
    return {"message": "Compétence ajoutée avec succès"}


@router.delete("/{id_perimetre}/competences/{id_competence}", status_code=204)
def supprimer_competence(id_perimetre: int, id_competence: int, db: Session = Depends(get_db)):
    _perimetre(db, id_perimetre)
    lien = db.get(m.PerimetreCompetence, (id_perimetre, id_competence))
    if not lien:
        raise HTTPException(status_code=404, detail="Compétence non liée à ce périmètre")
    db.delete(lien)
    db.commit()


@router.get("/{id_perimetre}/candidats-match", response_model=list[CandidatMatchSchema])
def lister_candidats_matching(
    id_perimetre: int,
    seuil: float = Query(60.0, ge=0, le=100),
    limite: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Candidats dont le score est au moins `seuil`, du meilleur au moins bon, avec le détail des critères."""
    perimetre = _perimetre(db, id_perimetre)
    return [
        {
            "id_candidat": candidat.id_candidat,
            "prenom": candidat.prenom,
            "nom": candidat.nom,
            "titre_poste": candidat.titre_poste,
            "localisation": candidat.localisation,
            "statut_disponibilite": candidat.statut_disponibilite,
            "score": round(resultat.score, 1),
            "criteres": resultat.criteres,
        }
        for candidat, resultat in matching_ia.lister_candidats_matching(
            db, perimetre, seuil=seuil, limite=limite
        )
    ]


@router.post("/{id_perimetre}/actualiser-scores", status_code=202)
def recalculer_scores(id_perimetre: int, db: Session = Depends(get_db)):
    """Recalcule et enregistre le score de tous les candidats actifs pour ce périmètre."""
    perimetre = _perimetre(db, id_perimetre)
    try:
        nombre = matching_ia.actualiser_matchings(db, perimetre)
    except Exception as e:
        db.rollback()
        logger.exception("Échec du recalcul des scores du périmètre %s", id_perimetre)
        raise HTTPException(status_code=500, detail="Erreur lors du recalcul des scores") from e
    return {
        "nombre_matchings": nombre,
        "perimetre_id": id_perimetre,
        "message": f"Scores recalculés pour {nombre} candidats",
    }
