"""Mes contrats (espace personnel) : je lis mon contrat de mission et je le signe avec un code reçu par mail.

Comme tout `/moi`, ces routes ne servent que la personne connectée. Limites de la signature : voir
`services/signature.py` (signature électronique simple, pas une signature qualifiée eIDAS).
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app import models as m
from app.database import get_db
from app.routers.moi import interimaire_connecte
from app.security import Acteur, exiger_personne
from app.services import rgpd, signature
from app.valeurs import StatutContrat

router = APIRouter(prefix="/moi/contrats", tags=["espace personnel"], dependencies=[Depends(exiger_personne)])


class CodeIn(BaseModel):
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class MonContrat(BaseModel):
    id_contrat: int
    statut: StatutContrat
    entreprise: str
    metier: str
    debut: datetime
    fin: datetime
    signe_le: Optional[datetime]


class MonContratDetail(MonContrat):
    contenu: str


def _ligne(c: m.Contrat) -> MonContrat:
    a = c.obligation.affectation
    return MonContrat(
        id_contrat=c.id_contrat, statut=c.statut, entreprise=a.mission.entreprise.nom, metier=a.mission.metier,
        debut=a.debut, fin=a.fin, signe_le=c.signe_le,
    )


def _mes_contrats(db: Session, acteur: Acteur):
    i = interimaire_connecte(db, acteur)
    return (
        db.query(m.Contrat)
        .join(m.ObligationContrat)
        .join(m.Affectation)
        .filter(m.Affectation.id_interimaire == i.id_interimaire, m.Contrat.statut != "annule")
    )


def _mon_contrat(db: Session, acteur: Acteur, id_contrat: int) -> m.Contrat:
    """Un contrat d'une autre personne est « non trouvé », comme un contrat inexistant."""
    c = _mes_contrats(db, acteur).filter(m.Contrat.id_contrat == id_contrat).first()
    if c is None:
        raise HTTPException(status_code=404, detail="Contrat non trouvé")
    return c


@router.get("", response_model=list[MonContrat])
def mes_contrats(acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Mes contrats, les plus récents d'abord (à signer et signés)."""
    return [_ligne(c) for c in _mes_contrats(db, acteur).order_by(m.Contrat.id_contrat.desc()).all()]


@router.get("/{id_contrat}", response_model=MonContratDetail)
def lire(id_contrat: int, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    c = _mon_contrat(db, acteur, id_contrat)
    return MonContratDetail(**_ligne(c).model_dump(), contenu=c.contenu)


@router.get("/{id_contrat}/telecharger")
def telecharger(id_contrat: int, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Le texte du contrat en fichier ; s'il est signé, avec la mention de signature et l'empreinte."""
    c = _mon_contrat(db, acteur, id_contrat)
    texte = c.contenu
    if c.statut == "signe":
        texte += (
            f"\n\nSigné électroniquement le {c.signe_le:%d/%m/%Y à %H h %M}."
            f"\nEmpreinte du contrat (sha256) : {c.empreinte}\n"
        )
    return Response(
        content=texte,
        media_type="text/plain; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="contrat-{c.id_contrat}.txt"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@router.post("/{id_contrat}/code", status_code=204)
def demander_un_code(id_contrat: int, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Envoie un code de signature à mon adresse mail."""
    c = _mon_contrat(db, acteur, id_contrat)
    try:
        signature.envoyer_le_code(c, interimaire_connecte(db, acteur).email)
    except signature.SignatureBloquee as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    except signature.CodeNonEnvoye as e:
        raise HTTPException(status_code=503, detail=str(e)) from e
    db.commit()


@router.post("/{id_contrat}/signer", response_model=MonContratDetail)
def signer(id_contrat: int, body: CodeIn, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Signe le contrat avec le code reçu. Un code faux compte comme un essai (cinq au plus)."""
    c = _mon_contrat(db, acteur, id_contrat)
    try:
        signature.signer(c, body.code)
    except (signature.CodeInvalide, signature.SignatureBloquee) as e:
        db.commit()  # l'essai raté doit être compté
        code = 422 if isinstance(e, signature.CodeInvalide) else 409
        raise HTTPException(status_code=code, detail=str(e)) from e
    rgpd.enregistrer_contact(interimaire_connecte(db, acteur))
    db.commit()
    return MonContratDetail(**_ligne(c).model_dump(), contenu=c.contenu)
