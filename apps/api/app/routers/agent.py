"""Ce que l'agent a appris : poids de ses critères, et commandes pour le faire apprendre de l'historique ou l'oublier.

Lecture ouverte à l'agence ; rejouer et réinitialiser sont réservés aux administrateurs (ils changent le classement).
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db
from app.security import exiger_admin
from app.services import apprentissage

router = APIRouter(prefix="/agent", tags=["agent"])


class CritereOut(BaseModel):
    code: str
    libelle: str
    depart: float
    poids: float
    #: Nombre de décisions où ce critère était présent.
    observations: int


class ApprentissageOut(BaseModel):
    criteres: list[CritereOut]
    #: Décisions apprises, par type (validee, refusee, absence, reponse_acceptee, reponse_refusee).
    decisions: dict[str, int]
    total: int
    derniere: Optional[datetime]


def _etat(db: Session) -> ApprentissageOut:
    actuels = apprentissage.poids(db)
    observations = {p.critere: p.observations for p in db.query(m.AgentPoids)}
    decisions = dict(
        db.query(m.AgentApprentissage.evenement, func.count()).group_by(m.AgentApprentissage.evenement).all()
    )
    return ApprentissageOut(
        criteres=[
            CritereOut(
                code=code, libelle=c.libelle, depart=c.depart, poids=round(actuels[code], 1),
                observations=observations.get(code, 0),
            )
            for code, c in apprentissage.CRITERES.items()
        ],
        decisions=decisions,
        total=sum(decisions.values()),
        derniere=db.query(func.max(m.AgentApprentissage.appris_le)).scalar(),
    )


@router.get("/apprentissage", response_model=ApprentissageOut)
def lire_l_apprentissage(db: Session = Depends(get_db)):
    """Poids actuels des critères de l'agent, comparés à ceux de départ, et nombre de décisions apprises."""
    return _etat(db)


@router.post("/apprentissage/rejouer", response_model=ApprentissageOut, dependencies=[Depends(exiger_admin)])
def rejouer_l_historique(db: Session = Depends(get_db)):
    """L'agent apprend de tout l'historique existant (une décision déjà apprise est ignorée)."""
    apprentissage.rejouer(db)
    db.commit()
    return _etat(db)


@router.post("/apprentissage/reinitialiser", response_model=ApprentissageOut, dependencies=[Depends(exiger_admin)])
def reinitialiser_l_apprentissage(db: Session = Depends(get_db)):
    """L'agent oublie tout et revient aux poids de départ."""
    apprentissage.reinitialiser(db)
    db.commit()
    return _etat(db)
