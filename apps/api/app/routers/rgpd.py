"""Conservation des données : qui prévenir, qui supprimer (règles dans app/services/rgpd.py)."""

from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.security import exiger_admin
from app.services import messagerie, rgpd

router = APIRouter(prefix="/rgpd", tags=["rgpd"])


class EcheanceOut(BaseModel):
    type: Literal["candidat", "interimaire"]
    id: int
    nom: str
    dernier_contact: datetime
    prevenu_le: datetime | None
    suppression_possible_le: datetime


class EcheancesOut(BaseModel):
    retention_jours: int
    preavis_jours: int
    a_prevenir: list[EcheanceOut]
    a_supprimer: list[EcheanceOut]


class PrevenanceIn(BaseModel):
    type: Literal["candidat", "interimaire"]
    id: int


def _sortie(echeance: rgpd.Echeance) -> EcheanceOut:
    return EcheanceOut(**vars(echeance))


@router.get("/echeances", response_model=EcheancesOut)
def lister_echeances(db: Session = Depends(get_db)):
    """Personnes à prévenir et personnes dont la suppression est possible."""
    a_prevenir, a_supprimer = rgpd.echeances(db)
    return EcheancesOut(
        retention_jours=settings.rgpd_retention_jours,
        preavis_jours=settings.rgpd_preavis_jours,
        a_prevenir=[_sortie(e) for e in a_prevenir],
        a_supprimer=[_sortie(e) for e in a_supprimer],
    )


@router.post("/prevenances", response_model=EcheanceOut)
def enregistrer_prevenance(body: PrevenanceIn, db: Session = Depends(get_db)):
    """Enregistre que la personne a été prévenue ; le délai de préavis démarre."""
    try:
        return _sortie(rgpd.prevenir(db, body.type, body.id))
    except rgpd.PersonneIntrouvable as e:
        raise HTTPException(status_code=404, detail="Personne non trouvée") from e
    except rgpd.PrevenanceImpossible as e:
        raise HTTPException(status_code=409, detail=str(e)) from e


class PreparationOut(BaseModel):
    id_message: int
    statut: str


@router.post("/prevenances/preparer", response_model=PreparationOut, status_code=201)
def preparer_prevenance(body: PrevenanceIn, db: Session = Depends(get_db)):
    """Prépare le message de prévenance, à valider dans la file des messages ; l'envoi enregistre la prévenance."""
    try:
        message = messagerie.preparer_prevenance(db, body.type, body.id)
    except messagerie.DestinataireIntrouvable as e:
        raise HTTPException(status_code=404, detail="Personne non trouvée") from e
    except rgpd.PrevenanceImpossible as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    return PreparationOut(id_message=message.id_message, statut=message.statut)


@router.post("/purge", response_model=list[EcheanceOut], dependencies=[Depends(exiger_admin)])
def purger(simuler: bool = True, db: Session = Depends(get_db)):
    """Anonymise les personnes dont la prévenance est échue (administrateurs).

    Simulation par défaut : `simuler=false` agit, de façon irréversible.
    """
    return [_sortie(e) for e in rgpd.purger(db, simuler=simuler)]
