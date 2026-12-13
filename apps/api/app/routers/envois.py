"""Envois de profils (PAI) — Phase 4.

Un envoi n'est créé que si : candidat actif et consentant, aucun blocage
(interdiction, refus d'entreprise, doublon) et score >= seuil. Chaque envoi
garde une trace RGPD (qui, quoi, quand, pourquoi).
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from app import heure, matching_ia
from app import models as m
from app.config import settings
from app.database import get_db
from app.security import Acteur, authentifier
from app.services import anonymat, messagerie, templates
from app.services.rgpd import enregistrer_contact
from app.valeurs import Canal, StatutEnvoi

router = APIRouter(prefix="/envois-profil", tags=["envois"])



class EnvoiCreate(BaseModel):
    id_candidat: int
    id_entreprise: int
    id_perimetre: int
    canal: Canal = "email"


class EnvoiUpdate(BaseModel):
    statut: StatutEnvoi


class EnvoiOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_envoi: int
    id_candidat: int
    id_entreprise: int
    id_perimetre: Optional[int]
    canal: str
    statut: str
    score: Optional[float]
    date_envoi: datetime
    log_rgpd: Optional[str]
    candidat_nom: str = ""
    entreprise_nom: str = ""


def _out(envoi: m.EnvoiProfil) -> EnvoiOut:
    """Envoi avec le nom du candidat et de l'entreprise, pour l'affichage."""
    sortie = EnvoiOut.model_validate(envoi)
    sortie.candidat_nom = f"{envoi.candidat.prenom} {envoi.candidat.nom}"
    sortie.entreprise_nom = envoi.entreprise.nom
    return sortie


def _trouver(db: Session, modele, id_, nom: str):
    obj = db.get(modele, id_)
    if not obj or getattr(obj, "supprime_le", None):
        raise HTTPException(status_code=404, detail=f"{nom} non trouvé(e)")
    return obj


@router.post("/", response_model=EnvoiOut, status_code=201)
def creer_envoi(body: EnvoiCreate, acteur: Acteur = Depends(authentifier), db: Session = Depends(get_db)):
    candidat = _trouver(db, m.Candidat, body.id_candidat, "Candidat")
    entreprise = _trouver(db, m.EntrepriseUtilisatrice, body.id_entreprise, "Entreprise")
    perimetre = _trouver(db, m.PerimetreRecherche, body.id_perimetre, "Périmètre")

    if not candidat.consentement_envoi:
        raise HTTPException(status_code=403, detail="Le candidat n'a pas donné son consentement")

    raisons = matching_ia.raisons_blocage(db, candidat, entreprise, perimetre)
    if raisons:
        raise HTTPException(status_code=409, detail=" ; ".join(raisons))

    score = matching_ia.calcul_score_candidat(db, candidat, perimetre).score
    if score < settings.seuil_envoi:
        raise HTTPException(
            status_code=422,
            detail=f"Score insuffisant: {score:.1f} < seuil {settings.seuil_envoi:.0f}",
        )

    envoi = m.EnvoiProfil(
        id_candidat=candidat.id_candidat,
        id_entreprise=entreprise.id_entreprise,
        id_perimetre=perimetre.id_perimetre,
        canal=body.canal,
        score=round(score, 1),
        log_rgpd=(
            f"{heure.maintenant().isoformat(timespec='seconds')} envoi du candidat "
            f"#{candidat.id_candidat} à l'entreprise #{entreprise.id_entreprise} "
            f"(périmètre #{perimetre.id_perimetre}, score {score:.1f}, canal {body.canal}); "
            f"consentement du {candidat.date_consentement} ; par {acteur.email}"
        ),
    )
    db.add(envoi)
    db.flush()
    enregistrer_contact(candidat)

    # Profil anonyme : ni nom, ni coordonnées de la personne dans ce que reçoit l'entreprise.
    valeurs = {
        "reference": anonymat.reference_profil(envoi.id_envoi),
        "metier": candidat.metier or perimetre.metier or "non précisé",
        "experience": (
            f"{candidat.experience_annees} an{'s' if candidat.experience_annees > 1 else ''}"
            if candidat.experience_annees is not None
            else "non précisée"
        ),
        "disponibilite": candidat.statut_disponibilite or "non précisée",
        "competences": ", ".join(sorted(cc.competence.nom for cc in candidat.competences)) or "non précisées",
    }
    contenu = templates.rendre("notification_entreprise", **valeurs)
    messagerie.creer_message(
        db,
        destinataire_type="entreprise",
        destinataire_id=entreprise.id_entreprise,
        contenu=contenu,
        objet=templates.rendre_objet("notification_entreprise", **valeurs),
        canal=body.canal,
        modele="notification_entreprise",
        id_envoi=envoi.id_envoi,
    )
    db.commit()
    return _out(envoi)


@router.get("/", response_model=list[EnvoiOut])
def lister_envois(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    statut: Optional[StatutEnvoi] = None,
    db: Session = Depends(get_db),
):
    q = db.query(m.EnvoiProfil)
    if statut:
        q = q.filter(m.EnvoiProfil.statut == statut)
    return [_out(e) for e in q.order_by(m.EnvoiProfil.id_envoi.desc()).offset(skip).limit(limit)]


def _envoi(db: Session, id_envoi: int) -> m.EnvoiProfil:
    envoi = db.get(m.EnvoiProfil, id_envoi)
    if not envoi:
        raise HTTPException(status_code=404, detail="Envoi non trouvé")
    return envoi


@router.get("/{id_envoi}", response_model=EnvoiOut)
def obtenir_envoi(id_envoi: int, db: Session = Depends(get_db)):
    return _out(_envoi(db, id_envoi))


@router.patch("/{id_envoi}", response_model=EnvoiOut)
def modifier_statut_envoi(
    id_envoi: int, body: EnvoiUpdate, acteur: Acteur = Depends(authentifier), db: Session = Depends(get_db)
):
    envoi = _envoi(db, id_envoi)
    envoi.statut = body.statut
    envoi.log_rgpd = (envoi.log_rgpd or "") + (
        f"\n{heure.maintenant().isoformat(timespec='seconds')} statut -> {body.statut} (par {acteur.email})"
    )
    db.commit()
    return _out(envoi)
