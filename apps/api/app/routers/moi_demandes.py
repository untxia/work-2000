"""Mes demandes à l'agence (espace personnel) : demander un acompte, écrire un message.

Comme tout `/moi`, ces routes ne servent que la personne connectée. L'agence les traite depuis
`routers/demandes.py`. Un acompte n'est qu'une demande suivie : aucun paiement n'est déclenché (voir `DemandeAcompte`).
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.config import settings
from app.database import get_db
from app.routers.moi import interimaire_connecte
from app.security import Acteur, exiger_personne
from app.services import rgpd
from app.valeurs import StatutAcompte

router = APIRouter(prefix="/moi", tags=["espace personnel"], dependencies=[Depends(exiger_personne)])

#: Garde-fou : au plus ce nombre de messages en attente de traitement par personne.
MESSAGES_EN_ATTENTE_MAX = 10
MESSAGE_MAX = 1000


class AcompteIn(BaseModel):
    montant_euros: int = Field(gt=0, description="Montant demandé, en euros entiers")


class MonAcompte(BaseModel):
    id_demande: int
    montant_euros: int
    statut: StatutAcompte
    demande_le: datetime
    traite_le: Optional[datetime]
    motif_refus: Optional[str]


class MessageIn(BaseModel):
    contenu: str = Field(min_length=1, max_length=MESSAGE_MAX)


class MonMessage(BaseModel):
    id_message: int
    contenu: str
    envoye_le: datetime
    traite_le: Optional[datetime]


@router.get("/acomptes", response_model=list[MonAcompte])
def mes_acomptes(acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Mes demandes d'acompte, les plus récentes d'abord (les 20 dernières)."""
    i = interimaire_connecte(db, acteur)
    return sorted(i.acomptes, key=lambda d: d.id_demande, reverse=True)[:20]


@router.post("/acomptes", response_model=MonAcompte, status_code=201)
def demander_un_acompte(body: AcompteIn, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Une seule demande en attente à la fois, dans la limite fixée par l'agence (`ACOMPTE_MAX_EUROS`)."""
    i = interimaire_connecte(db, acteur)
    if body.montant_euros > settings.acompte_max_euros:
        raise HTTPException(status_code=422, detail=f"Un acompte ne peut pas dépasser {settings.acompte_max_euros} euros")
    if any(d.statut == "en_attente" for d in i.acomptes):
        raise HTTPException(status_code=409, detail="Vous avez déjà une demande d'acompte en attente")
    demande = m.DemandeAcompte(id_interimaire=i.id_interimaire, montant_euros=body.montant_euros)
    db.add(demande)
    rgpd.enregistrer_contact(i)
    db.commit()
    return demande


@router.get("/messages-agence", response_model=list[MonMessage])
def mes_messages(acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Mes messages à l'agence, les plus récents d'abord (les 30 derniers)."""
    i = interimaire_connecte(db, acteur)
    return sorted(i.messages_agence, key=lambda x: x.id_message, reverse=True)[:30]


@router.post("/messages-agence", response_model=MonMessage, status_code=201)
def ecrire_a_l_agence(body: MessageIn, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    i = interimaire_connecte(db, acteur)
    contenu = body.contenu.strip()
    if not contenu:
        raise HTTPException(status_code=422, detail="Le message est vide")
    if sum(x.traite_le is None for x in i.messages_agence) >= MESSAGES_EN_ATTENTE_MAX:
        raise HTTPException(
            status_code=409, detail="Vous avez déjà beaucoup de messages en attente : l'agence va vous répondre"
        )
    message = m.MessageAgence(id_interimaire=i.id_interimaire, contenu=contenu, envoye_le=heure.maintenant())
    db.add(message)
    rgpd.enregistrer_contact(i)
    db.commit()
    return message
