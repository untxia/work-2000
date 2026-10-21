"""Calendrier du planning et indisponibilités des intérimaires.

Le calendrier réunit, sur une période, les créneaux (proposés ou validés) et les indisponibilités de
tous les intérimaires actifs : c'est la vue « qui est où cette semaine ».
"""

from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db
from app.routers.interimaires import trouver
from app.validation import naif

#: Plus longue période demandable : un trimestre suffit à un calendrier et borne la taille de la réponse.
PERIODE_MAX = timedelta(days=93)

router = APIRouter(prefix="/planning", tags=["planning"])
indisponibilites_router = APIRouter(prefix="/interimaires", tags=["planning"])


class IndisponibiliteCreate(BaseModel):
    debut: datetime
    fin: datetime
    #: Court et facultatif. Ne pas y inscrire de donnée de santé.
    motif: Optional[str] = Field(default=None, max_length=200)

    @model_validator(mode="after")
    def _coherence(self):
        if naif(self.fin) <= naif(self.debut):
            raise ValueError("La période doit finir après son début")
        return self


class IndisponibiliteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_indisponibilite: int
    id_interimaire: int
    debut: datetime
    fin: datetime
    motif: Optional[str]
    #: `agence` ou `interimaire` (déclarée par la personne dans son espace).
    origine: str = "agence"


class CreneauCalendrier(BaseModel):
    id_affectation: int
    id_mission: int
    id_interimaire: int
    interimaire_nom: str
    id_entreprise: int
    entreprise: str
    #: Secteur de l'entreprise : il donne sa couleur (une par thème, pas une par société).
    secteur: Optional[str]
    metier: str
    localisation: str
    debut: datetime
    fin: datetime
    statut: str
    origine: str


class IndisponibiliteCalendrier(BaseModel):
    id_indisponibilite: int
    id_interimaire: int
    interimaire_nom: str
    debut: datetime
    fin: datetime
    motif: Optional[str]
    #: `agence` ou `interimaire` (déclarée par la personne dans son espace).
    origine: str = "agence"


class Calendrier(BaseModel):
    du: datetime
    au: datetime
    creneaux: list[CreneauCalendrier]
    indisponibilites: list[IndisponibiliteCalendrier]


@router.get("/", response_model=Calendrier)
def calendrier(
    du: datetime = Query(..., description="Début de la période (inclus)"),
    au: datetime = Query(..., description="Fin de la période (exclue)"),
    id_interimaire: Optional[int] = Query(None, description="Se limiter à une personne"),
    db: Session = Depends(get_db),
):
    """Créneaux proposés ou validés et indisponibilités qui chevauchent [du, au[ (93 jours au plus)."""
    debut, fin = naif(du), naif(au)
    if fin <= debut:
        raise HTTPException(status_code=422, detail="La période doit finir après son début")
    if fin - debut > PERIODE_MAX:
        raise HTTPException(status_code=422, detail="Période trop longue : 93 jours au plus")

    creneaux = db.query(m.Affectation).filter(
        m.Affectation.statut != "annule", m.Affectation.debut < fin, m.Affectation.fin > debut
    )
    indispos = db.query(m.Indisponibilite).filter(m.Indisponibilite.debut < fin, m.Indisponibilite.fin > debut)
    if id_interimaire is not None:
        creneaux = creneaux.filter(m.Affectation.id_interimaire == id_interimaire)
        indispos = indispos.filter(m.Indisponibilite.id_interimaire == id_interimaire)

    return Calendrier(
        du=debut,
        au=fin,
        creneaux=[
            CreneauCalendrier(
                id_affectation=a.id_affectation,
                id_mission=a.id_mission,
                id_interimaire=a.id_interimaire,
                interimaire_nom=f"{a.interimaire.prenom} {a.interimaire.nom}",
                id_entreprise=a.mission.id_entreprise,
                entreprise=a.mission.entreprise.nom,
                secteur=a.mission.entreprise.secteur,
                metier=a.mission.metier,
                localisation=a.mission.localisation,
                debut=a.debut,
                fin=a.fin,
                statut=a.statut,
                origine=a.origine,
            )
            for a in creneaux.order_by(m.Affectation.debut, m.Affectation.id_affectation)
            if not a.interimaire.supprime_le
        ],
        indisponibilites=[
            IndisponibiliteCalendrier(
                id_indisponibilite=x.id_indisponibilite,
                id_interimaire=x.id_interimaire,
                interimaire_nom=f"{x.interimaire.prenom} {x.interimaire.nom}",
                debut=x.debut,
                fin=x.fin,
                motif=x.motif,
                origine=x.origine,
            )
            for x in indispos.order_by(m.Indisponibilite.debut, m.Indisponibilite.id_indisponibilite)
            if not x.interimaire.supprime_le
        ],
    )


@indisponibilites_router.get("/{id_interimaire}/indisponibilites", response_model=list[IndisponibiliteOut])
def lister_indisponibilites(id_interimaire: int, db: Session = Depends(get_db)):
    """Indisponibilités de la personne, de la plus proche à la plus lointaine."""
    return sorted(trouver(db, id_interimaire).indisponibilites, key=lambda x: x.debut)


@indisponibilites_router.post(
    "/{id_interimaire}/indisponibilites", response_model=IndisponibiliteOut, status_code=201
)
def declarer_indisponibilite(id_interimaire: int, body: IndisponibiliteCreate, db: Session = Depends(get_db)):
    """Déclare une période d'indisponibilité.

    Une affectation déjà validée sur cette période n'est pas annulée : elle est à traiter (absence) par
    un humain. La déclaration sert aux propositions à venir et aux alertes de validation.
    """
    i = trouver(db, id_interimaire)
    x = m.Indisponibilite(
        id_interimaire=i.id_interimaire,
        debut=naif(body.debut),
        fin=naif(body.fin),
        motif=(body.motif or "").strip() or None,
    )
    db.add(x)
    db.commit()
    return x


@indisponibilites_router.delete("/{id_interimaire}/indisponibilites/{id_indisponibilite}", status_code=204)
def supprimer_indisponibilite(id_interimaire: int, id_indisponibilite: int, db: Session = Depends(get_db)):
    i = trouver(db, id_interimaire)
    x = db.get(m.Indisponibilite, id_indisponibilite)
    if not x or x.id_interimaire != i.id_interimaire:
        raise HTTPException(status_code=404, detail="Indisponibilité non trouvée")
    db.delete(x)
    db.commit()
