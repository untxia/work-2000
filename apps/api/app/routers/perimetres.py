"""Gestion des périmètres de recherche (critères de matching).

Endpoints CRUD pour créer, lister, modifier et supprimer les périmètres.
Un périmètre définit les critères de recherche pour trouver des candidats:
- Métier (ROME, libellé)
- Localisation + rayon
- Expérience requise
- Compétences obligatoires/optionnelles
"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app import matching_ia
from app import models as m
from app.database import get_db

logger = logging.getLogger(__name__)

# ============================================================
# SCHEMAS PYDANTIC
# ============================================================


class PerimetreCompetenceSchema(BaseModel):
    """Compétence liée à un périmètre."""
    id_competence: int
    obligatoire: bool = False

    class Config:
        from_attributes = True


class PerimetreCreateSchema(BaseModel):
    """Créer un nouveau périmètre."""
    metier: Optional[str] = None
    code_rome: Optional[str] = None
    localisation: str
    rayon_km: Optional[int] = None
    experience_min: Optional[int] = None
    experience_max: Optional[int] = None
    description: Optional[str] = None


class PerimetreUpdateSchema(BaseModel):
    """Mettre à jour un périmètre."""
    metier: Optional[str] = None
    code_rome: Optional[str] = None
    localisation: Optional[str] = None
    rayon_km: Optional[int] = None
    experience_min: Optional[int] = None
    experience_max: Optional[int] = None
    description: Optional[str] = None


class PerimetreResponseSchema(BaseModel):
    """Réponse avec détails du périmètre."""
    id_perimetre: int
    metier: Optional[str]
    code_rome: Optional[str]
    localisation: str
    rayon_km: Optional[int]
    experience_min: Optional[int]
    experience_max: Optional[int]
    description: Optional[str]
    competences: list[PerimetreCompetenceSchema] = []

    class Config:
        from_attributes = True


class CandidatMatchSchema(BaseModel):
    """Candidat avec score de matching."""
    id_candidat: int
    prenom: str
    nom: str
    titre_poste: Optional[str]
    localisation: Optional[str]
    statut_disponibilite: str
    score: float
    criteres: dict


# ============================================================
# ROUTER
# ============================================================

router = APIRouter(prefix="/perimetres", tags=["perimetres"])


@router.get("/", response_model=list[PerimetreResponseSchema])
def lister_perimetres(
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Liste tous les périmètres de recherche."""
    perimetres = db.query(m.PerimetreRecherche).offset(skip).limit(limit).all()
    return perimetres


@router.post("/", response_model=PerimetreResponseSchema, status_code=201)
def creer_perimetre(
    body: PerimetreCreateSchema,
    db: Session = Depends(get_db)
):
    """Crée un nouveau périmètre de recherche.

    Args:
        metier: Libellé du métier (ex: "Boucher")
        code_rome: Code ROME (ex: "D1104")
        localisation: Lieu (ex: "Pau")
        rayon_km: Rayon de recherche en km
        experience_min: Expérience minimale requise
        experience_max: Expérience maximale
        description: Description libre du périmètre

    Returns:
        Périmètre créé avec ses détails
    """
    perimetre = m.PerimetreRecherche(
        metier=body.metier,
        code_rome=body.code_rome,
        localisation=body.localisation,
        rayon_km=body.rayon_km,
        experience_min=body.experience_min,
        experience_max=body.experience_max,
        description=body.description
    )
    db.add(perimetre)
    db.commit()
    db.refresh(perimetre)
    return perimetre


@router.get("/{id_perimetre}", response_model=PerimetreResponseSchema)
def obtenir_perimetre(
    id_perimetre: int,
    db: Session = Depends(get_db)
):
    """Récupère les détails d'un périmètre."""
    perimetre = db.query(m.PerimetreRecherche).filter(
        m.PerimetreRecherche.id_perimetre == id_perimetre
    ).first()

    if not perimetre:
        raise HTTPException(status_code=404, detail="Périmètre non trouvé")

    return perimetre


@router.patch("/{id_perimetre}", response_model=PerimetreResponseSchema)
def mettre_a_jour_perimetre(
    id_perimetre: int,
    body: PerimetreUpdateSchema,
    db: Session = Depends(get_db)
):
    """Met à jour un périmètre de recherche."""
    perimetre = db.query(m.PerimetreRecherche).filter(
        m.PerimetreRecherche.id_perimetre == id_perimetre
    ).first()

    if not perimetre:
        raise HTTPException(status_code=404, detail="Périmètre non trouvé")

    # Mettre à jour uniquement les champs fournis
    if body.metier is not None:
        perimetre.metier = body.metier
    if body.code_rome is not None:
        perimetre.code_rome = body.code_rome
    if body.localisation is not None:
        perimetre.localisation = body.localisation
    if body.rayon_km is not None:
        perimetre.rayon_km = body.rayon_km
    if body.experience_min is not None:
        perimetre.experience_min = body.experience_min
    if body.experience_max is not None:
        perimetre.experience_max = body.experience_max
    if body.description is not None:
        perimetre.description = body.description

    db.commit()
    db.refresh(perimetre)
    return perimetre


@router.delete("/{id_perimetre}", status_code=204)
def supprimer_perimetre(
    id_perimetre: int,
    db: Session = Depends(get_db)
):
    """Supprime un périmètre de recherche."""
    perimetre = db.query(m.PerimetreRecherche).filter(
        m.PerimetreRecherche.id_perimetre == id_perimetre
    ).first()

    if not perimetre:
        raise HTTPException(status_code=404, detail="Périmètre non trouvé")

    db.delete(perimetre)
    db.commit()
    return None


@router.post("/{id_perimetre}/competences", status_code=201)
def ajouter_competence(
    id_perimetre: int,
    body: PerimetreCompetenceSchema,
    db: Session = Depends(get_db)
):
    """Ajoute une compétence obligatoire/optionnelle au périmètre.

    Args:
        id_perimetre: ID du périmètre
        id_competence: ID de la compétence
        obligatoire: True si obligatoire, False si optionnelle

    Returns:
        {"message": "Compétence ajoutée"}
    """
    perimetre = db.query(m.PerimetreRecherche).filter(
        m.PerimetreRecherche.id_perimetre == id_perimetre
    ).first()

    if not perimetre:
        raise HTTPException(status_code=404, detail="Périmètre non trouvé")

    # Vérifier que la compétence existe
    competence = db.query(m.Competence).filter(
        m.Competence.id_competence == body.id_competence
    ).first()

    if not competence:
        raise HTTPException(status_code=404, detail="Compétence non trouvée")

    # Vérifier que la compétence n'est pas déjà liée
    existe = db.query(m.PerimetreCompetence).filter(
        m.PerimetreCompetence.id_perimetre == id_perimetre,
        m.PerimetreCompetence.id_competence == body.id_competence
    ).first()

    if existe:
        raise HTTPException(
            status_code=409,
            detail="Cette compétence est déjà liée au périmètre"
        )

    # Créer le lien
    perimetre_comp = m.PerimetreCompetence(
        id_perimetre=id_perimetre,
        id_competence=body.id_competence,
        obligatoire=body.obligatoire
    )
    db.add(perimetre_comp)
    db.commit()

    return {"message": "Compétence ajoutée avec succès"}


@router.delete("/{id_perimetre}/competences/{id_competence}", status_code=204)
def supprimer_competence(
    id_perimetre: int,
    id_competence: int,
    db: Session = Depends(get_db)
):
    """Supprime une compétence du périmètre."""
    perimetre = db.query(m.PerimetreRecherche).filter(
        m.PerimetreRecherche.id_perimetre == id_perimetre
    ).first()

    if not perimetre:
        raise HTTPException(status_code=404, detail="Périmètre non trouvé")

    perimetre_comp = db.query(m.PerimetreCompetence).filter(
        m.PerimetreCompetence.id_perimetre == id_perimetre,
        m.PerimetreCompetence.id_competence == id_competence
    ).first()

    if not perimetre_comp:
        raise HTTPException(
            status_code=404,
            detail="Compétence non liée à ce périmètre"
        )

    db.delete(perimetre_comp)
    db.commit()
    return None


@router.get("/{id_perimetre}/candidats-match", response_model=list[CandidatMatchSchema])
def lister_candidats_matching(
    id_perimetre: int,
    seuil: float = Query(60.0, ge=0, le=100),
    limite: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Liste les candidats avec scores de matching pour ce périmètre.

    Args:
        id_perimetre: ID du périmètre de recherche
        seuil: Score minimum (0-100, défaut: 60)
        limite: Nombre max de candidats (défaut: 20)

    Returns:
        Liste de candidats triés par score décroissant, avec détails scoring
    """
    perimetre = db.query(m.PerimetreRecherche).filter(
        m.PerimetreRecherche.id_perimetre == id_perimetre
    ).first()

    if not perimetre:
        raise HTTPException(status_code=404, detail="Périmètre non trouvé")

    # Utiliser la logique de matching
    candidats_scores = matching_ia.lister_candidats_matching(
        db,
        perimetre,
        seuil=seuil,
        limite=limite
    )

    # Formater la réponse
    resultats = []
    for candidat, score_obj in candidats_scores:
        resultats.append({
            "id_candidat": candidat.id_candidat,
            "prenom": candidat.prenom,
            "nom": candidat.nom,
            "titre_poste": candidat.titre_poste,
            "localisation": candidat.localisation,
            "statut_disponibilite": candidat.statut_disponibilite,
            "score": round(score_obj.score, 1),
            "criteres": score_obj.criteres
        })

    return resultats


@router.post("/{id_perimetre}/actualiser-scores", status_code=202)
def recalculer_scores(
    id_perimetre: int,
    db: Session = Depends(get_db)
):
    """Recalcule et persiste tous les scores de matching pour ce périmètre.

    Cette opération:
    1. Récupère tous les candidats
    2. Calcule le score pour chacun
    3. Crée/met à jour les enregistrements Matching en DB
    4. Persiste les détails des critères (MatchingCritere)

    Returns:
        {"nombre_matchings": count, "perimetre_id": id_perimetre}
    """
    perimetre = db.query(m.PerimetreRecherche).filter(
        m.PerimetreRecherche.id_perimetre == id_perimetre
    ).first()

    if not perimetre:
        raise HTTPException(status_code=404, detail="Périmètre non trouvé")

    try:
        count = matching_ia.actualiser_matchings(db, perimetre)
        return {
            "nombre_matchings": count,
            "perimetre_id": id_perimetre,
            "message": f"Scores recalculés pour {count} candidats"
        }
    except Exception as e:
        db.rollback()
        logger.exception("Échec du recalcul des scores du périmètre %s", id_perimetre)
        raise HTTPException(
            status_code=500,
            detail="Erreur lors du recalcul des scores"
        ) from e
