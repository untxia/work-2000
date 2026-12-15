"""Échéances légales : DPAE et contrats d'une mission (règles dans app/services/obligations.py)."""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db
from app.security import Acteur, authentifier
from app.services import obligations
from app.valeurs import StatutObligation

router = APIRouter(prefix="/obligations", tags=["obligations"])


class ObligationOut(BaseModel):
    id_obligation: int
    id_affectation: int
    id_mission: int
    type_obligation: str
    libelle: str
    description: str
    statut: str
    echeance: datetime
    #: `traite`, `en_retard`, `bientot` (sous 2 jours) ou `dans_les_delais`.
    delai: str
    #: Mission validée moins de 48 h avant son début : à traiter tout de suite.
    derniere_minute: bool
    valide_le: Optional[datetime]
    valide_par: Optional[str]
    transmis_le: Optional[datetime]
    reference: Optional[str]
    interimaire_nom: str
    entreprise_nom: str
    mission_metier: str
    mission_debut: datetime
    #: État du contrat généré (`a_signer`, `signe`, `annule`), `None` tant qu'il n'est pas généré.
    contrat_statut: Optional[str]
    id_contrat: Optional[int]


class TransmissionIn(BaseModel):
    reference: Optional[str] = None


def _out(o: m.ObligationContrat) -> ObligationOut:
    a = o.affectation
    regle = obligations.REGLES[o.type_obligation]
    return ObligationOut(
        id_obligation=o.id_obligation,
        id_affectation=o.id_affectation,
        id_mission=a.id_mission,
        type_obligation=o.type_obligation,
        libelle=regle.libelle,
        description=regle.description,
        statut=o.statut,
        echeance=o.echeance,
        delai=obligations.delai(o),
        derniere_minute=obligations.derniere_minute(o),
        valide_le=o.valide_le,
        valide_par=o.valide_par,
        transmis_le=o.transmis_le,
        reference=o.reference,
        interimaire_nom=f"{a.interimaire.prenom} {a.interimaire.nom}",
        entreprise_nom=a.mission.entreprise.nom,
        mission_metier=a.mission.metier,
        mission_debut=a.mission.date_debut,
        contrat_statut=o.contrat.statut if o.contrat else None,
        id_contrat=o.contrat.id_contrat if o.contrat else None,
    )


def _obligation(db: Session, id_obligation: int) -> m.ObligationContrat:
    o = db.get(m.ObligationContrat, id_obligation)
    if not o:
        raise HTTPException(status_code=404, detail="Formalité non trouvée")
    return o


@router.get("/", response_model=list[ObligationOut])
def lister_obligations(
    statut: Optional[StatutObligation] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """Formalités par échéance croissante (les plus urgentes d'abord)."""
    q = db.query(m.ObligationContrat)
    if statut:
        q = q.filter(m.ObligationContrat.statut == statut)
    q = q.order_by(m.ObligationContrat.echeance, m.ObligationContrat.id_obligation)
    return [_out(o) for o in q.offset(skip).limit(limit)]


class LotIn(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=200)


class RefusLot(BaseModel):
    id_obligation: int
    raison: str


class ResultatLot(BaseModel):
    validees: list[ObligationOut]
    #: Formalités laissées telles quelles, avec la raison (déjà validée, numéro de sécu manquant...).
    refusees: list[RefusLot]


@router.post("/valider-lot", response_model=ResultatLot)
def valider_lot(body: LotIn, acteur: Acteur = Depends(authentifier), db: Session = Depends(get_db)):
    """Valide plusieurs formalités d'un clic (le valideur est le même pour toutes).

    Chaque formalité est jugée seule : celles qui ne peuvent pas être validées sont renvoyées avec leur raison, sans
    empêcher les autres.
    """
    validees: list[m.ObligationContrat] = []
    refusees: list[RefusLot] = []
    for id_obligation in dict.fromkeys(body.ids):  # sans doublon, dans l'ordre demandé
        o = db.get(m.ObligationContrat, id_obligation)
        if o is None:
            refusees.append(RefusLot(id_obligation=id_obligation, raison="Formalité non trouvée"))
            continue
        try:
            obligations.valider(o, acteur.email)
        except obligations.ObligationNonTraitable as e:
            refusees.append(RefusLot(id_obligation=id_obligation, raison=str(e)))
        else:
            validees.append(o)
    db.commit()
    return ResultatLot(validees=[_out(o) for o in validees], refusees=refusees)


@router.post("/{id_obligation}/valider", response_model=ObligationOut)
def valider_obligation(id_obligation: int, acteur: Acteur = Depends(authentifier), db: Session = Depends(get_db)):
    """Clic de validation : la formalité est prête à partir. Le nom du valideur est conservé."""
    o = _obligation(db, id_obligation)
    try:
        obligations.valider(o, acteur.email)
    except obligations.ObligationNonTraitable as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    db.commit()
    return _out(o)


@router.post("/{id_obligation}/transmettre", response_model=ObligationOut)
def transmettre_obligation(id_obligation: int, body: TransmissionIn, db: Session = Depends(get_db)):
    """Enregistre que le document est parti, avec une référence facultative (accusé de réception, numéro)."""
    o = _obligation(db, id_obligation)
    try:
        obligations.transmettre(o, body.reference)
    except obligations.ObligationNonTraitable as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    db.commit()
    return _out(o)
