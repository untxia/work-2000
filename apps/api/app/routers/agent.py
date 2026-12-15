"""L'agent, côté agence : ce qu'il a appris (poids de ses critères) et sa veille sur tout le logiciel (constats).

Lecture et avis ouverts à l'agence ; rejouer et réinitialiser l'apprentissage sont réservés aux administrateurs (ils
changent le classement des propositions).
"""

from datetime import datetime
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db
from app.security import exiger_admin
from app.services import apprentissage, rappels, vigilance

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
    decisions = dict(db.query(m.AgentApprentissage.evenement, func.count()).group_by(m.AgentApprentissage.evenement).all())
    return ApprentissageOut(
        criteres=[
            CritereOut(
                code=code,
                libelle=c.libelle,
                depart=c.depart,
                poids=round(actuels[code], 1),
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


class ConstatOut(BaseModel):
    cle: str
    type: str
    categorie: str
    libelle: str
    titre: str
    detail: str
    action: str
    cible: str
    id_cible: int
    score: int
    important: bool
    #: `urgent`, `important` ou `a_prevoir` (seuils de services/vigilance.py).
    urgence: str
    #: Faux pour une obligation légale : pas de bouton « pas pertinent ».
    masquable: bool


class VigilanceOut(BaseModel):
    constats: list[ConstatOut]
    #: Nombre de constats par catégorie (dossiers, contrats, rgpd, planning), et libellés des catégories.
    par_categorie: dict[str, int]
    categories: dict[str, str]
    importants: int


class AvisIn(BaseModel):
    cle: str
    type: str
    avis: Literal["utile", "inutile"]


@router.get("/vigilance", response_model=VigilanceOut)
def lire_la_vigilance(db: Session = Depends(get_db)):
    """Tout ce qui demande une action (dossiers, contrats, RGPD, planning), du plus urgent au moins urgent."""
    notes = vigilance.constats(db)
    constats = [
        ConstatOut(
            cle=c.cle,
            type=c.type,
            categorie=vigilance.TYPES[c.type].categorie,
            libelle=vigilance.TYPES[c.type].libelle,
            titre=c.titre,
            detail=c.detail,
            action=vigilance.TYPES[c.type].action,
            cible=c.cible,
            id_cible=c.id_cible,
            score=note,
            important=note >= vigilance.SEUIL_IMPORTANT,
            urgence=vigilance.urgence(note),
            masquable=vigilance.TYPES[c.type].masquable,
        )
        for c, note in notes
    ]
    par_categorie = {code: sum(1 for c in constats if c.categorie == code) for code in vigilance.CATEGORIES}
    return VigilanceOut(
        constats=constats,
        par_categorie=par_categorie,
        categories=vigilance.CATEGORIES,
        importants=sum(1 for c in constats if c.important),
    )


@router.post("/vigilance/avis", status_code=204)
def donner_un_avis(body: AvisIn, db: Session = Depends(get_db)):
    """« Utile » ou « pas pertinent » sur un constat : l'agent en tient compte pour les prochains."""
    if body.type not in vigilance.TYPES:
        raise HTTPException(status_code=422, detail="Type de constat inconnu")
    try:
        vigilance.donner_un_avis(db, body.cle, body.type, body.avis)
    except vigilance.AvisImpossible as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    db.commit()


class RecapitulatifOut(BaseModel):
    points: int
    destinataires: list[str]
    envoye: bool
    raison: Optional[str]


@router.post("/vigilance/recapitulatif", response_model=RecapitulatifOut, dependencies=[Depends(exiger_admin)])
def envoyer_le_recapitulatif(db: Session = Depends(get_db)):
    """Envoie tout de suite aux administrateurs, par mail, les points urgents de la veille."""
    r = vigilance.envoyer_le_recapitulatif(db)
    return RecapitulatifOut(points=r.points, destinataires=r.destinataires, envoye=r.envoye, raison=r.raison)


class RappelsOut(BaseModel):
    #: Messages créés, à valider dans « Messages » : l'agent n'envoie rien lui-même.
    prepares: int
    ids_messages: list[int]
    #: Combien de rappels n'ont pas été préparés, par raison.
    ignores: dict[str, int]


@router.post("/rappels", response_model=RappelsOut)
def preparer_les_rappels(db: Session = Depends(get_db)):
    """L'agent prépare les rappels (contrats à signer, heures à saisir ou à valider) ; un humain les valide ensuite."""
    resultat = rappels.preparer(db)
    return RappelsOut(
        prepares=len(resultat.messages),
        ids_messages=[x.id_message for x in resultat.messages],
        ignores=dict(resultat.ignores),
    )
