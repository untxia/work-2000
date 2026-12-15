"""Mes relevés d'heures (espace personnel) : je saisis les heures que j'ai réellement faites sur mes créneaux validés.

Comme tout `/moi`, ces routes ne servent que la personne connectée : l'identifiant vient du compte. Le client ou
l'agence valident ensuite mes heures ; si elles sont contestées, je les ressaisis (le motif m'est montré).
"""

from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.database import get_db
from app.routers.moi import interimaire_connecte
from app.routers.releves import ReleveIn, ReleveOut, erreur_http, releve_out
from app.security import Acteur, exiger_personne
from app.services import releves, rgpd

router = APIRouter(prefix="/moi/releves", tags=["espace personnel"], dependencies=[Depends(exiger_personne)])

#: Les créneaux dont on peut saisir ou revoir les heures : les 60 derniers jours.
FENETRE = timedelta(days=60)


class MonReleveCreneau(BaseModel):
    """Un de mes créneaux validés et commencés, avec mon relevé s'il existe."""

    id_affectation: int
    metier: str
    entreprise: str
    localisation: str
    debut: datetime
    fin: datetime
    pause_minutes: int
    releve: Optional[ReleveOut]


def _creneau(a: m.Affectation) -> MonReleveCreneau:
    return MonReleveCreneau(
        id_affectation=a.id_affectation, metier=a.mission.metier, entreprise=a.mission.entreprise.nom,
        localisation=a.mission.localisation, debut=a.debut, fin=a.fin, pause_minutes=a.pause_minutes,
        releve=releve_out(a.releve) if a.releve else None,
    )


@router.get("", response_model=list[MonReleveCreneau])
def mes_releves(acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    """Mes créneaux validés déjà commencés (60 derniers jours), les plus récents d'abord, avec l'état de mon relevé."""
    i = interimaire_connecte(db, acteur)
    maintenant = heure.maintenant()
    q = (
        db.query(m.Affectation)
        .filter(
            m.Affectation.id_interimaire == i.id_interimaire,
            m.Affectation.statut == "valide",
            m.Affectation.debut <= maintenant,
            m.Affectation.debut >= maintenant - FENETRE,
        )
        .order_by(m.Affectation.debut.desc(), m.Affectation.id_affectation.desc())
    )
    return [_creneau(a) for a in q]


@router.put("/{id_affectation}", response_model=MonReleveCreneau)
def saisir_mes_heures(
    id_affectation: int, body: ReleveIn, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)
):
    """Je saisis (ou je corrige) mes heures réelles sur un de mes créneaux. Impossible une fois le relevé validé."""
    i = interimaire_connecte(db, acteur)
    a = db.get(m.Affectation, id_affectation)
    if a is None or a.id_interimaire != i.id_interimaire:
        raise HTTPException(status_code=404, detail="Créneau non trouvé")
    try:
        r = releves.saisir(a, body.debut, body.fin, body.pause_minutes, "interimaire", heure.maintenant())
    except ValueError as e:
        raise erreur_http(e) from e
    db.add(r)
    rgpd.enregistrer_contact(i)
    db.commit()
    return _creneau(a)
