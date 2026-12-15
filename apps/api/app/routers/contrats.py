"""Contrats de mission, côté agence : générer le contrat d'une formalité validée, suivre les signatures, annuler.

La personne signe depuis son espace (`routers/moi_contrats.py`). Les règles (texte, états, signature) sont dans
`services/contrats.py` et `services/signature.py`.
"""

from datetime import datetime
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db
from app.security import Acteur, authentifier, exiger_gestionnaire
from app.services import contrats
from app.valeurs import MotifRecours, StatutContrat

router = APIRouter(prefix="/contrats", tags=["contrats"])


class ContratIn(BaseModel):
    motif_recours: MotifRecours
    #: Obligatoire pour un remplacement.
    salarie_remplace: Optional[str] = Field(default=None, max_length=contrats.TEXTE_MAX)
    qualification: str = Field(max_length=contrats.TEXTE_MAX)
    remuneration_horaire: Decimal = Field(description="Taux horaire brut en euros")


class ContratLigne(BaseModel):
    id_contrat: int
    id_obligation: int
    id_affectation: int
    statut: StatutContrat
    interimaire_nom: str
    entreprise: str
    metier: str
    debut: datetime
    fin: datetime
    signe_le: Optional[datetime]
    cree_le: datetime


class ContratDetail(ContratLigne):
    contenu: str
    empreinte: str


def _ligne(c: m.Contrat) -> ContratLigne:
    a = c.obligation.affectation
    return ContratLigne(
        id_contrat=c.id_contrat, id_obligation=c.id_obligation, id_affectation=a.id_affectation, statut=c.statut,
        interimaire_nom=f"{a.interimaire.prenom} {a.interimaire.nom}", entreprise=a.mission.entreprise.nom,
        metier=a.mission.metier, debut=a.debut, fin=a.fin, signe_le=c.signe_le, cree_le=c.cree_le,
    )


def _detail(c: m.Contrat) -> ContratDetail:
    return ContratDetail(**_ligne(c).model_dump(), contenu=c.contenu, empreinte=c.empreinte)


def _contrat(db: Session, id_contrat: int) -> m.Contrat:
    c = db.get(m.Contrat, id_contrat)
    if c is None:
        raise HTTPException(status_code=404, detail="Contrat non trouvé")
    return c


@router.get("", response_model=list[ContratLigne])
def lister(
    statut: Optional[StatutContrat] = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _: Acteur = Depends(authentifier),
):
    """Les contrats, du plus récent au plus ancien."""
    q = db.query(m.Contrat)
    if statut:
        q = q.filter(m.Contrat.statut == statut)
    return [_ligne(c) for c in q.order_by(m.Contrat.id_contrat.desc()).offset(skip).limit(limit).all()]


@router.get("/{id_contrat}", response_model=ContratDetail)
def obtenir(id_contrat: int, db: Session = Depends(get_db), _: Acteur = Depends(authentifier)):
    return _detail(_contrat(db, id_contrat))


@router.put("/obligation/{id_obligation}", response_model=ContratDetail)
def generer(
    id_obligation: int,
    body: ContratIn,
    db: Session = Depends(get_db),
    _: Acteur = Depends(exiger_gestionnaire),
):
    """Génère le contrat de mission d'une formalité validée (ou le régénère tant qu'il n'est pas signé)."""
    obligation = db.get(m.ObligationContrat, id_obligation)
    if obligation is None:
        raise HTTPException(status_code=404, detail="Formalité non trouvée")
    try:
        contrat = contrats.generer(
            db, obligation, body.motif_recours, body.salarie_remplace, body.qualification, body.remuneration_horaire
        )
    except contrats.ContratBloque as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    except contrats.ContratInvalide as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    db.commit()
    return _detail(contrat)


@router.post("/{id_contrat}/annuler", response_model=ContratDetail)
def annuler(id_contrat: int, db: Session = Depends(get_db), _: Acteur = Depends(exiger_gestionnaire)):
    contrat = _contrat(db, id_contrat)
    try:
        contrats.annuler(contrat)
    except contrats.ContratBloque as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    db.commit()
    return _detail(contrat)
