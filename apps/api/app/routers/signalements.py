"""Signalements : ce que les intérimaires ont fait dans leur espace personnel et que l'agence doit traiter.

Trois files, toutes calculées à la demande (rien n'est dupliqué en base) :
- les **pièces à vérifier** : déposées par la personne, pas encore contrôlées ;
- les **empêchements** : un intérimaire a répondu « je ne peux pas » sur une mission déjà validée, en cours ou à venir ;
- les **absences à traiter** : une absence déclarée par la personne touche une mission déjà validée.

Les deux dernières ne modifient aucune mission : l'agence décide (« Absence » sur la mission, remplacement).
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db

router = APIRouter(prefix="/signalements", tags=["signalements"])


class PieceASignaler(BaseModel):
    id_interimaire: int
    interimaire_nom: str
    id_document: int
    type_document: str
    date_reception: datetime


class EmpechementSignale(BaseModel):
    id_affectation: int
    id_mission: int
    id_interimaire: int
    interimaire_nom: str
    metier: str
    entreprise: str
    debut: datetime
    fin: datetime
    motif: Optional[str]


class AbsenceASignaler(BaseModel):
    id_indisponibilite: int
    id_interimaire: int
    interimaire_nom: str
    debut: datetime
    fin: datetime
    motif: Optional[str]
    #: Missions validées touchées par cette absence.
    missions: list[EmpechementSignale]


class SignalementsOut(BaseModel):
    pieces_a_verifier: list[PieceASignaler]
    empechements: list[EmpechementSignale]
    absences_a_traiter: list[AbsenceASignaler]


def _nom(i: m.Interimaire) -> str:
    return f"{i.prenom} {i.nom}"


def _empechement(a: m.Affectation) -> EmpechementSignale:
    return EmpechementSignale(
        id_affectation=a.id_affectation,
        id_mission=a.id_mission,
        id_interimaire=a.id_interimaire,
        interimaire_nom=_nom(a.interimaire),
        metier=a.mission.metier,
        entreprise=a.mission.entreprise.nom,
        debut=a.debut,
        fin=a.fin,
        motif=a.reponse_motif,
    )


@router.get("/", response_model=SignalementsOut)
def lister_les_signalements(db: Session = Depends(get_db)):
    """Pièces à vérifier, empêchements et absences à traiter, les plus anciens ou les plus proches d'abord."""
    maintenant = datetime.now()

    pieces = (
        db.query(m.DocumentInterimaire)
        .join(m.Interimaire)
        .filter(m.DocumentInterimaire.verification == "a_verifier", m.Interimaire.supprime_le.is_(None))
        .order_by(m.DocumentInterimaire.date_reception, m.DocumentInterimaire.id_document)
    )
    empechements = (
        db.query(m.Affectation)
        .join(m.Interimaire)
        .filter(
            m.Affectation.statut == "valide",
            m.Affectation.reponse_interimaire == "refuse",
            m.Affectation.fin >= maintenant,
            m.Interimaire.supprime_le.is_(None),
        )
        .order_by(m.Affectation.debut)
    )
    absences = (
        db.query(m.Indisponibilite)
        .join(m.Interimaire)
        .filter(
            m.Indisponibilite.origine == "interimaire",
            m.Indisponibilite.fin >= maintenant,
            m.Interimaire.supprime_le.is_(None),
        )
        .order_by(m.Indisponibilite.debut)
    )

    a_traiter = []
    for x in absences:
        touchees = [
            a
            for a in x.interimaire.affectations
            if a.statut == "valide" and a.debut < x.fin and a.fin > x.debut and a.fin >= maintenant
        ]
        if touchees:
            a_traiter.append(
                AbsenceASignaler(
                    id_indisponibilite=x.id_indisponibilite,
                    id_interimaire=x.id_interimaire,
                    interimaire_nom=_nom(x.interimaire),
                    debut=x.debut,
                    fin=x.fin,
                    motif=x.motif,
                    missions=[_empechement(a) for a in touchees],
                )
            )

    return SignalementsOut(
        pieces_a_verifier=[
            PieceASignaler(
                id_interimaire=d.id_interimaire,
                interimaire_nom=_nom(d.interimaire),
                id_document=d.id_document,
                type_document=d.type_document,
                date_reception=d.date_reception,
            )
            for d in pieces
        ],
        empechements=[_empechement(a) for a in empechements],
        absences_a_traiter=a_traiter,
    )
