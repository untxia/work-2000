"""Mon coffre-fort (espace personnel) : mes bulletins de paie et documents déposés par l'agence.

Les contrats signés se lisent et se téléchargent dans `routers/moi_contrats.py`. Comme tout `/moi`, ces routes ne servent
que la personne connectée ; un document d'une autre personne est « non trouvé ».
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.routers.coffre import DocumentCoffreOut, depot_en_base
from app.routers.moi import interimaire_connecte
from app.security import Acteur, exiger_personne
from app.services import espace

router = APIRouter(prefix="/moi/coffre", tags=["espace personnel"], dependencies=[Depends(exiger_personne)])


@router.get("", response_model=list[DocumentCoffreOut])
def mes_documents(acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    i = interimaire_connecte(db, acteur)
    return [depot_en_base(d) for d in sorted(i.coffre, key=lambda d: d.id_document, reverse=True)]


@router.get("/{id_document}/fichier")
def telecharger(id_document: int, acteur: Acteur = Depends(exiger_personne), db: Session = Depends(get_db)):
    i = interimaire_connecte(db, acteur)
    d = next((d for d in i.coffre if d.id_document == id_document), None)
    if d is None:
        raise HTTPException(status_code=404, detail="Document non trouvé")
    return espace.reponse_fichier(d)
