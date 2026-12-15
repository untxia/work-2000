"""Portail des entreprises utilisatrices : exprimer un besoin, suivre ses missions, valider les heures.

Accès par lien secret (voir `services/portail.py`), sans compte. Chaque route est limitée à l'entreprise du lien :
aucun identifiant d'une autre entreprise n'est lu dans la requête. Une demande de l'entreprise devient une mission
`origine="entreprise"` : l'agence la voit dans son planning, l'agent propose des candidats (si la proposition
automatique est active) et un humain valide, comme pour toute mission.
"""

from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.orm import Session

from app import heure, validation
from app import models as m
from app.config import settings
from app.database import get_db
from app.routers.releves import ContestationIn, ReleveOut, erreur_http, releve_out
from app.security import exiger_entreprise
from app.services import agent, releves
from app.valeurs import StatutMission, StatutReleve

router = APIRouter(prefix="/portail", tags=["portail entreprise"])

#: Garde-fou : un lien qui fuite ne doit pas permettre d'inonder l'agence de demandes.
BESOINS_OUVERTS_MAX = 20
#: Un besoin se déclare au plus un an à l'avance.
HORIZON_JOURS = 366


class BesoinIn(BaseModel):
    metier: str = Field(min_length=2, max_length=120)
    localisation: str = Field(min_length=2, max_length=120)
    date_debut: datetime
    date_fin: datetime
    nombre_postes: int = Field(default=1, ge=1, le=50)
    precisions: Optional[str] = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def _coherence(self):
        self.date_debut, self.date_fin = validation.naif(self.date_debut), validation.naif(self.date_fin)
        maintenant = heure.maintenant()
        if self.date_fin < self.date_debut:
            raise ValueError("La date de fin est antérieure à la date de début")
        if self.date_fin <= maintenant:
            raise ValueError("Ce besoin est déjà terminé")
        if self.date_debut > maintenant + timedelta(days=HORIZON_JOURS):
            raise ValueError("Ce besoin est trop lointain : indiquez-le plus près de la date")
        return self


class EntreprisePortail(BaseModel):
    nom: str
    libelle_acces: Optional[str]
    acces_expire_le: datetime


class MissionPortail(BaseModel):
    id_mission: int
    metier: str
    localisation: str
    date_debut: datetime
    date_fin: datetime
    nombre_postes: int
    statut: StatutMission
    origine: str
    precisions: Optional[str]
    #: Prénom et nom des intérimaires dont la venue est confirmée par l'agence.
    interimaires: list[str]


class RelevePortail(ReleveOut):
    interimaire: str
    metier: str
    prevu_debut: datetime
    prevu_fin: datetime


def _missions_de(db: Session, acces: m.AccesEntreprise):
    return db.query(m.Mission).filter(m.Mission.id_entreprise == acces.id_entreprise)


def _mission_portail(mission: m.Mission) -> MissionPortail:
    noms = sorted(
        f"{a.interimaire.prenom} {a.interimaire.nom}" for a in mission.affectations if a.statut == "valide"
    )
    return MissionPortail(
        id_mission=mission.id_mission, metier=mission.metier, localisation=mission.localisation,
        date_debut=mission.date_debut, date_fin=mission.date_fin, nombre_postes=mission.nombre_postes,
        statut=mission.statut, origine=mission.origine, precisions=mission.precisions, interimaires=noms,
    )


def _ligne(r: m.ReleveHeures) -> RelevePortail:
    a = r.affectation
    return RelevePortail(
        **releve_out(r).model_dump(), interimaire=f"{a.interimaire.prenom} {a.interimaire.nom}",
        metier=a.mission.metier, prevu_debut=a.debut, prevu_fin=a.fin,
    )


def _releve_de(db: Session, acces: m.AccesEntreprise, id_releve: int) -> m.ReleveHeures:
    """Relevé d'un créneau de cette entreprise ; un identifiant d'une autre entreprise est « non trouvé »."""
    r = (
        db.query(m.ReleveHeures)
        .join(m.Affectation)
        .join(m.Mission)
        .filter(m.ReleveHeures.id_releve == id_releve, m.Mission.id_entreprise == acces.id_entreprise)
        .first()
    )
    if r is None:
        raise HTTPException(status_code=404, detail="Relevé non trouvé")
    return r


@router.get("/moi", response_model=EntreprisePortail)
def mon_entreprise(acces: m.AccesEntreprise = Depends(exiger_entreprise)):
    return EntreprisePortail(
        nom=acces.entreprise.nom, libelle_acces=acces.libelle, acces_expire_le=acces.expire_le
    )


@router.get("/missions", response_model=list[MissionPortail])
def mes_missions(acces: m.AccesEntreprise = Depends(exiger_entreprise), db: Session = Depends(get_db)):
    """Les missions de l'entreprise, la plus récente d'abord (les 100 dernières)."""
    missions = _missions_de(db, acces).order_by(m.Mission.date_debut.desc()).limit(100).all()
    return [_mission_portail(x) for x in missions]


@router.post("/besoins", response_model=MissionPortail, status_code=201)
def exprimer_un_besoin(
    body: BesoinIn, acces: m.AccesEntreprise = Depends(exiger_entreprise), db: Session = Depends(get_db)
):
    """Crée une mission demandée par l'entreprise ; l'agent propose des candidats si la proposition auto est active."""
    ouverts = (
        _missions_de(db, acces)
        .filter(m.Mission.origine == "entreprise", m.Mission.statut == "ajoutee", m.Mission.date_fin > heure.maintenant())
        .count()
    )
    if ouverts >= BESOINS_OUVERTS_MAX:
        raise HTTPException(
            status_code=409, detail="Trop de demandes en attente : l'agence doit d'abord traiter les précédentes"
        )
    mission = m.Mission(
        id_entreprise=acces.id_entreprise, origine="entreprise", **body.model_dump(),
    )
    db.add(mission)
    db.flush()
    if settings.agent_proposition_auto:
        agent.proposer(db, mission)
    db.commit()
    return _mission_portail(mission)


@router.post("/besoins/{id_mission}/annuler", response_model=MissionPortail)
def annuler_un_besoin(
    id_mission: int, acces: m.AccesEntreprise = Depends(exiger_entreprise), db: Session = Depends(get_db)
):
    """Annule une demande que l'agence n'a pas encore confirmée (aucun intérimaire validé dessus)."""
    mission = _missions_de(db, acces).filter(m.Mission.id_mission == id_mission).first()
    if mission is None or mission.origine != "entreprise":
        raise HTTPException(status_code=404, detail="Demande non trouvée")
    if mission.statut != "ajoutee" or any(a.statut == "valide" for a in mission.affectations):
        raise HTTPException(
            status_code=409, detail="L'agence a déjà confirmé cette mission : contactez-la pour la modifier"
        )
    mission.statut = "annulee"
    for a in mission.affectations:
        a.statut = "annule"
    db.commit()
    return _mission_portail(mission)


@router.get("/releves", response_model=list[RelevePortail])
def mes_releves(
    statut: Optional[StatutReleve] = None,
    acces: m.AccesEntreprise = Depends(exiger_entreprise),
    db: Session = Depends(get_db),
):
    """Les relevés d'heures des intérimaires de l'entreprise, du plus récent au plus ancien (les 200 derniers)."""
    q = (
        db.query(m.ReleveHeures)
        .join(m.Affectation)
        .join(m.Mission)
        .filter(m.Mission.id_entreprise == acces.id_entreprise)
    )
    if statut:
        q = q.filter(m.ReleveHeures.statut == statut)
    return [_ligne(r) for r in q.order_by(m.ReleveHeures.fin.desc()).limit(200).all()]


@router.post("/releves/{id_releve}/valider", response_model=ReleveOut)
def valider_les_heures(
    id_releve: int, acces: m.AccesEntreprise = Depends(exiger_entreprise), db: Session = Depends(get_db)
):
    r = _releve_de(db, acces, id_releve)
    try:
        releves.valider(r, "client", heure.maintenant())
    except ValueError as e:
        raise erreur_http(e) from e
    db.commit()
    return releve_out(r)


@router.post("/releves/{id_releve}/contester", response_model=ReleveOut)
def contester_les_heures(
    id_releve: int,
    body: ContestationIn,
    acces: m.AccesEntreprise = Depends(exiger_entreprise),
    db: Session = Depends(get_db),
):
    r = _releve_de(db, acces, id_releve)
    try:
        releves.contester(r, body.motif)
    except ValueError as e:
        raise erreur_http(e) from e
    db.commit()
    return releve_out(r)
