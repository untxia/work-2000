"""Coffre-fort d'une personne, côté agence : déposer un bulletin de paie ou une attestation, les lister, les retirer.

La personne les retrouve sur son espace (`routers/moi_coffre.py`) avec ses contrats signés. Fichiers : mêmes règles que
les pièces du dossier (`services/espace.py`) ; ils sont conservés chiffrés.

Limite connue : le coffre est une commodité pour la personne, pas l'archive légale de l'agence (les bulletins ont une
durée de conservation légale, voir « Pièges connus » d'ARCHITECTURE.md).
"""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app import crypto, heure
from app import models as m
from app.database import get_db
from app.routers.interimaires import trouver as trouver_interimaire
from app.security import Acteur, authentifier, exiger_gestionnaire
from app.services import espace
from app.valeurs import CategorieCoffre

router = APIRouter(prefix="/interimaires/{id_interimaire}/coffre", tags=["coffre-fort"])


class DepotCoffre(BaseModel):
    categorie: CategorieCoffre
    libelle: str = Field(min_length=2, max_length=120, description="Ex. « Bulletin de paie - novembre 2026 »")
    nom_fichier: str = Field(max_length=255)
    contenu: str


class DocumentCoffreOut(BaseModel):
    id_document: int
    categorie: CategorieCoffre
    libelle: str
    nom_fichier: str
    taille: int
    depose_le: datetime
    depose_par: str


def _document(db: Session, id_interimaire: int, id_document: int) -> m.DocumentCoffre:
    d = db.get(m.DocumentCoffre, id_document)
    if d is None or d.id_interimaire != id_interimaire:
        raise HTTPException(status_code=404, detail="Document non trouvé")
    return d


def depot_en_base(d: m.DocumentCoffre) -> DocumentCoffreOut:
    return DocumentCoffreOut(
        id_document=d.id_document, categorie=d.categorie, libelle=d.libelle, nom_fichier=d.nom_fichier,
        taille=d.taille, depose_le=d.depose_le, depose_par=d.depose_par,
    )


@router.get("", response_model=list[DocumentCoffreOut])
def lister(id_interimaire: int, db: Session = Depends(get_db), _: Acteur = Depends(authentifier)):
    i = trouver_interimaire(db, id_interimaire)
    return [depot_en_base(d) for d in sorted(i.coffre, key=lambda d: d.id_document, reverse=True)]


@router.post("", response_model=DocumentCoffreOut, status_code=201)
def deposer(
    id_interimaire: int,
    body: DepotCoffre,
    db: Session = Depends(get_db),
    acteur: Acteur = Depends(exiger_gestionnaire),
):
    i = trouver_interimaire(db, id_interimaire)
    if len(i.coffre) >= espace.DOCUMENTS_MAX * 5:
        raise HTTPException(status_code=409, detail="Le coffre de cette personne est plein")
    try:
        octets, mime = espace.lire_fichier(body.contenu)
    except espace.FichierInvalide as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    d = m.DocumentCoffre(
        id_interimaire=i.id_interimaire, categorie=body.categorie, libelle=body.libelle.strip(),
        nom_fichier=espace.nom_de_fichier(body.nom_fichier, mime), type_mime=mime, taille=len(octets),
        contenu=crypto.chiffrer_octets(octets), depose_le=heure.maintenant(), depose_par=acteur.email,
    )
    db.add(d)
    db.commit()
    return depot_en_base(d)


@router.get("/{id_document}/fichier")
def telecharger(id_interimaire: int, id_document: int, db: Session = Depends(get_db), _: Acteur = Depends(authentifier)):
    return espace.reponse_fichier(_document(db, id_interimaire, id_document))


@router.delete("/{id_document}", status_code=204)
def retirer(
    id_interimaire: int, id_document: int, db: Session = Depends(get_db), _: Acteur = Depends(exiger_gestionnaire)
):
    db.delete(_document(db, id_interimaire, id_document))
    db.commit()
