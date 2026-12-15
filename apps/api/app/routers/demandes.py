"""Demandes des personnes, côté agence : décider des acomptes, traiter les messages reçus.

Les personnes les créent depuis leur espace (`routers/moi_demandes.py`). La veille de l'agent les remonte tant
qu'elles ne sont pas traitées (`services/vigilance.py`).
"""

from datetime import datetime
from typing import Annotated, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, StringConstraints
from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.database import get_db
from app.security import Acteur, authentifier, exiger_gestionnaire
from app.valeurs import StatutAcompte

acomptes_router = APIRouter(prefix="/acomptes", tags=["demandes"])
messages_router = APIRouter(prefix="/messages-recus", tags=["demandes"])


class AcompteAgence(BaseModel):
    id_demande: int
    id_interimaire: int
    interimaire_nom: str
    montant_euros: int
    statut: StatutAcompte
    demande_le: datetime
    traite_le: Optional[datetime]
    traite_par: Optional[str]
    motif_refus: Optional[str]


class RefusIn(BaseModel):
    motif: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class MessageRecu(BaseModel):
    id_message: int
    id_interimaire: int
    interimaire_nom: str
    contenu: str
    envoye_le: datetime
    traite_le: Optional[datetime]
    traite_par: Optional[str]


def _acompte(d: m.DemandeAcompte) -> AcompteAgence:
    i = d.interimaire
    return AcompteAgence(
        id_demande=d.id_demande, id_interimaire=d.id_interimaire, interimaire_nom=f"{i.prenom} {i.nom}",
        montant_euros=d.montant_euros, statut=d.statut, demande_le=d.demande_le, traite_le=d.traite_le,
        traite_par=d.traite_par, motif_refus=d.motif_refus,
    )


def _message(x: m.MessageAgence) -> MessageRecu:
    i = x.interimaire
    return MessageRecu(
        id_message=x.id_message, id_interimaire=x.id_interimaire, interimaire_nom=f"{i.prenom} {i.nom}",
        contenu=x.contenu, envoye_le=x.envoye_le, traite_le=x.traite_le, traite_par=x.traite_par,
    )


def _demande_en_attente(db: Session, id_demande: int) -> m.DemandeAcompte:
    d = db.get(m.DemandeAcompte, id_demande)
    if d is None:
        raise HTTPException(status_code=404, detail="Demande non trouvée")
    if d.statut != "en_attente":
        raise HTTPException(status_code=409, detail="Cette demande a déjà été traitée")
    return d


@acomptes_router.get("", response_model=list[AcompteAgence])
def lister_les_acomptes(
    statut: Optional[StatutAcompte] = None,
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _: Acteur = Depends(authentifier),
):
    q = db.query(m.DemandeAcompte)
    if statut:
        q = q.filter(m.DemandeAcompte.statut == statut)
    return [_acompte(d) for d in q.order_by(m.DemandeAcompte.id_demande.desc()).limit(limit).all()]


@acomptes_router.post("/{id_demande}/accorder", response_model=AcompteAgence)
def accorder(id_demande: int, db: Session = Depends(get_db), acteur: Acteur = Depends(exiger_gestionnaire)):
    """Enregistre la décision d'accorder l'acompte ; le versement et la déduction sur la paie restent à faire."""
    d = _demande_en_attente(db, id_demande)
    d.statut, d.traite_le, d.traite_par = "accordee", heure.maintenant(), acteur.email
    db.commit()
    return _acompte(d)


@acomptes_router.post("/{id_demande}/refuser", response_model=AcompteAgence)
def refuser(id_demande: int, body: RefusIn, db: Session = Depends(get_db), acteur: Acteur = Depends(exiger_gestionnaire)):
    d = _demande_en_attente(db, id_demande)
    d.statut, d.traite_le, d.traite_par = "refusee", heure.maintenant(), acteur.email
    d.motif_refus = body.motif
    db.commit()
    return _acompte(d)


@messages_router.get("", response_model=list[MessageRecu])
def lister_les_messages(
    traites: bool = Query(default=False, description="Inclure les messages déjà traités"),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _: Acteur = Depends(authentifier),
):
    q = db.query(m.MessageAgence)
    if not traites:
        q = q.filter(m.MessageAgence.traite_le.is_(None))
    return [_message(x) for x in q.order_by(m.MessageAgence.id_message.desc()).limit(limit).all()]


@messages_router.post("/{id_message}/traiter", response_model=MessageRecu)
def traiter(id_message: int, db: Session = Depends(get_db), acteur: Acteur = Depends(exiger_gestionnaire)):
    """Marque le message comme traité (l'agence a répondu par ses canaux habituels)."""
    x = db.get(m.MessageAgence, id_message)
    if x is None:
        raise HTTPException(status_code=404, detail="Message non trouvé")
    if x.traite_le is None:
        x.traite_le, x.traite_par = heure.maintenant(), acteur.email
        db.commit()
    return _message(x)
