"""Relevés d'heures, côté agence : voir ce qui a été saisi, saisir pour quelqu'un, valider, contester, exporter pour la paie.

Les règles (heures cohérentes, états, qui peut quoi) sont dans `services/releves.py`. La personne saisit ses heures
depuis son espace (`routers/moi_releves.py`) et l'entreprise cliente les valide depuis son portail (`routers/portail.py`) ;
l'agence peut faire les deux à leur place (une validation reçue par téléphone ou sur papier, par exemple).
"""

import csv
import io
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.orm import Session

from app import heure, validation
from app import models as m
from app.database import get_db
from app.security import Acteur, authentifier, exiger_gestionnaire
from app.services import releves
from app.valeurs import StatutReleve

router = APIRouter(prefix="/releves", tags=["relevés d'heures"])

#: Nombre maximal de lignes d'un export ou d'une liste (au-delà, affiner la période).
LIGNES_MAX = 2000


class ReleveIn(BaseModel):
    debut: datetime
    fin: datetime
    pause_minutes: int = Field(default=0, ge=0, le=600)

    @model_validator(mode="after")
    def _heures_naives(self):
        self.debut, self.fin = validation.naif(self.debut), validation.naif(self.fin)
        return self


class ContestationIn(BaseModel):
    motif: str = Field(max_length=releves.MOTIF_MAX)


class ReleveOut(BaseModel):
    id_releve: int
    id_affectation: int
    debut: datetime
    fin: datetime
    pause_minutes: int
    #: Minutes travaillées, pause déduite.
    minutes: int
    statut: StatutReleve
    saisi_par: str
    saisi_le: datetime
    valide_par: Optional[str]
    valide_le: Optional[datetime]
    motif_contestation: Optional[str]


class ReleveAgence(ReleveOut):
    id_mission: int
    id_interimaire: int
    interimaire_nom: str
    entreprise: str
    metier: str
    prevu_debut: datetime
    prevu_fin: datetime


class ReleveManquant(BaseModel):
    """Créneau validé, commencé, dont les heures n'ont pas encore été saisies."""

    id_affectation: int
    id_mission: int
    id_interimaire: int
    interimaire_nom: str
    entreprise: str
    metier: str
    debut: datetime
    fin: datetime


def releve_out(r: m.ReleveHeures) -> ReleveOut:
    return ReleveOut(
        id_releve=r.id_releve, id_affectation=r.id_affectation, debut=r.debut, fin=r.fin,
        pause_minutes=r.pause_minutes, minutes=releves.minutes(r), statut=r.statut, saisi_par=r.saisi_par,
        saisi_le=r.saisi_le, valide_par=r.valide_par, valide_le=r.valide_le, motif_contestation=r.motif_contestation,
    )


def _nom(i: m.Interimaire) -> str:
    return f"{i.prenom} {i.nom}"


def _ligne(r: m.ReleveHeures) -> ReleveAgence:
    a = r.affectation
    return ReleveAgence(
        **releve_out(r).model_dump(), id_mission=a.id_mission, id_interimaire=a.id_interimaire,
        interimaire_nom=_nom(a.interimaire), entreprise=a.mission.entreprise.nom, metier=a.mission.metier,
        prevu_debut=a.debut, prevu_fin=a.fin,
    )


def _releve(db: Session, id_releve: int) -> m.ReleveHeures:
    r = db.get(m.ReleveHeures, id_releve)
    if r is None:
        raise HTTPException(status_code=404, detail="Relevé non trouvé")
    return r


def erreur_http(e: ValueError) -> HTTPException:
    """Traduit une erreur des règles de relevé : 409 si l'état ne le permet pas, 422 si les heures sont incohérentes."""
    code = 409 if isinstance(e, releves.ReleveBloque) else 422
    return HTTPException(status_code=code, detail=str(e))


@router.get("", response_model=list[ReleveAgence])
def lister(
    statut: Optional[StatutReleve] = None,
    id_mission: Optional[int] = None,
    id_interimaire: Optional[int] = None,
    du: Optional[datetime] = Query(default=None, description="Créneaux qui finissent à partir de cette date"),
    au: Optional[datetime] = Query(default=None, description="Créneaux qui commencent avant cette date"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=LIGNES_MAX),
    db: Session = Depends(get_db),
    _: Acteur = Depends(authentifier),
):
    """Les relevés, du plus récent au plus ancien."""
    q = db.query(m.ReleveHeures).join(m.Affectation)
    if statut:
        q = q.filter(m.ReleveHeures.statut == statut)
    if id_mission is not None:
        q = q.filter(m.Affectation.id_mission == id_mission)
    if id_interimaire is not None:
        q = q.filter(m.Affectation.id_interimaire == id_interimaire)
    if du is not None:
        q = q.filter(m.ReleveHeures.fin >= validation.naif(du))
    if au is not None:
        q = q.filter(m.ReleveHeures.debut < validation.naif(au))
    q = q.order_by(m.ReleveHeures.debut.desc(), m.ReleveHeures.id_releve.desc())
    return [_ligne(r) for r in q.offset(skip).limit(limit)]


@router.get("/manquants", response_model=list[ReleveManquant])
def manquants(db: Session = Depends(get_db)):
    """Créneaux validés, commencés, sans relevé : à relancer (les plus anciens d'abord, 200 au plus)."""
    deja = db.query(m.ReleveHeures.id_affectation)
    q = (
        db.query(m.Affectation)
        .filter(
            m.Affectation.statut == "valide",
            m.Affectation.debut <= heure.maintenant(),
            m.Affectation.id_affectation.not_in(deja),
        )
        .order_by(m.Affectation.debut, m.Affectation.id_affectation)
        .limit(200)
    )
    return [
        ReleveManquant(
            id_affectation=a.id_affectation, id_mission=a.id_mission, id_interimaire=a.id_interimaire,
            interimaire_nom=_nom(a.interimaire), entreprise=a.mission.entreprise.nom, metier=a.mission.metier,
            debut=a.debut, fin=a.fin,
        )
        for a in q
    ]


@router.put("/affectation/{id_affectation}", response_model=ReleveAgence)
def saisir_pour_la_personne(id_affectation: int, body: ReleveIn, db: Session = Depends(get_db)):
    """L'agence saisit (ou corrige) les heures d'un créneau à la place de la personne."""
    a = db.get(m.Affectation, id_affectation)
    if a is None:
        raise HTTPException(status_code=404, detail="Créneau non trouvé")
    try:
        r = releves.saisir(a, body.debut, body.fin, body.pause_minutes, "agence", heure.maintenant())
    except ValueError as e:
        raise erreur_http(e) from e
    db.add(r)
    db.commit()
    return _ligne(r)


@router.post("/{id_releve}/valider", response_model=ReleveAgence)
def valider(id_releve: int, db: Session = Depends(get_db)):
    """L'agence valide les heures (validation reçue de l'entreprise par un autre moyen que le portail)."""
    r = _releve(db, id_releve)
    try:
        releves.valider(r, "agence", heure.maintenant())
    except ValueError as e:
        raise erreur_http(e) from e
    db.commit()
    return _ligne(r)


@router.post("/{id_releve}/contester", response_model=ReleveAgence)
def contester(id_releve: int, body: ContestationIn, db: Session = Depends(get_db)):
    """L'agence demande une nouvelle saisie : la personne voit le motif dans son espace."""
    r = _releve(db, id_releve)
    try:
        releves.contester(r, body.motif)
    except ValueError as e:
        raise erreur_http(e) from e
    db.commit()
    return _ligne(r)


def _cellule(valeur: str) -> str:
    """Neutralise une cellule qu'Excel prendrait pour une formule (injection par un nom saisi à l'extérieur)."""
    return "'" + valeur if valeur[:1] in ("=", "+", "-", "@", "\t", "\r") else valeur


@router.get("/export.csv", dependencies=[Depends(exiger_gestionnaire)])
def exporter(
    du: datetime = Query(..., description="Créneaux qui commencent à partir de cette date"),
    au: datetime = Query(..., description="Créneaux qui commencent avant cette date"),
    db: Session = Depends(get_db),
):
    """Heures **validées** de la période, en CSV (séparateur « ; », ouvert directement par Excel) pour la paie.

    Ne contient que le nom, l'entreprise et les heures : aucune donnée bancaire ni de sécurité sociale.
    """
    debut, fin = validation.naif(du), validation.naif(au)
    if fin <= debut:
        raise HTTPException(status_code=422, detail="La période doit finir après son début")
    lignes = (
        db.query(m.ReleveHeures)
        .join(m.Affectation)
        .filter(m.ReleveHeures.statut == "valide", m.ReleveHeures.debut >= debut, m.ReleveHeures.debut < fin)
        .order_by(m.ReleveHeures.debut, m.ReleveHeures.id_releve)
        .limit(LIGNES_MAX + 1)
        .all()
    )
    if len(lignes) > LIGNES_MAX:
        raise HTTPException(status_code=422, detail=f"Plus de {LIGNES_MAX} relevés : choisissez une période plus courte")
    sortie = io.StringIO()
    ecrivain = csv.writer(sortie, delimiter=";", lineterminator="\r\n")
    ecrivain.writerow(
        ["Intérimaire", "Entreprise", "Métier", "Date", "Début", "Fin", "Pause (min)", "Heures", "Validé par", "Validé le"]
    )
    for r in lignes:
        a = r.affectation
        heures = f"{releves.minutes(r) / 60:.2f}".replace(".", ",")
        ecrivain.writerow([
            _cellule(_nom(a.interimaire)), _cellule(a.mission.entreprise.nom), _cellule(a.mission.metier),
            f"{r.debut:%d/%m/%Y}", f"{r.debut:%H:%M}", f"{r.fin:%H:%M}", r.pause_minutes, heures,
            r.valide_par or "", f"{r.valide_le:%d/%m/%Y %H:%M}" if r.valide_le else "",
        ])
    return Response(
        content="﻿" + sortie.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="heures-validees.csv"', "X-Content-Type-Options": "nosniff"},
    )
