"""Authentification et droits.

Trois façons d'accéder à l'API, toutes par l'en-tête `Authorization: Bearer ...` :

- un **jeton de connexion** obtenu avec `POST /auth/connexion` (comptes utilisateurs, rôle du compte) ;
- la **clé de service** WORK2000_API_KEY, pour les automatismes (serveur MCP, scripts) : droits de recruteur ;
- **aucune**, uniquement en développement tant qu'aucune clé ni aucun compte n'existe (accès ouvert).

Rôles : `admin` (tout, comptes, suppression définitive), `recruteur` (lecture et écriture),
`lecteur` (lecture seule). Les routes réservées aux administrateurs ajoutent `Depends(exiger_admin)`.
"""

import hmac
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session

from app import models as m
from app.config import settings
from app.database import get_db
from app.services import comptes

METHODES_LECTURE = {"GET", "HEAD", "OPTIONS"}


@dataclass(frozen=True)
class Acteur:
    """Qui fait la requête : sert aux droits et à la traçabilité."""

    email: str
    nom: str
    role: str
    #: `jeton`, `cle_service` ou `acces_ouvert`.
    via: str


def _non_authentifie(detail: str = "Authentification requise") -> HTTPException:
    return HTTPException(status_code=401, detail=detail)


def authentifier(
    request: Request, authorization: str | None = Header(default=None), db: Session = Depends(get_db)
) -> Acteur:
    jeton = authorization[len("Bearer "):] if authorization and authorization.startswith("Bearer ") else ""

    if jeton and settings.api_key and hmac.compare_digest(jeton, settings.api_key):
        acteur = Acteur("service", "Clé de service", "recruteur", "cle_service")
    elif jeton:
        id_utilisateur = comptes.lire_jeton(jeton)
        utilisateur = db.get(m.Utilisateur, id_utilisateur) if id_utilisateur is not None else None
        if utilisateur is None or not utilisateur.actif:
            raise _non_authentifie("Session invalide ou expirée : reconnectez-vous")
        acteur = Acteur(utilisateur.email, utilisateur.nom, utilisateur.role, "jeton")
    elif _acces_ouvert(db):
        acteur = Acteur("developpement", "Accès ouvert", "admin", "acces_ouvert")
    else:
        raise _non_authentifie()

    if acteur.role == "lecteur" and request.method not in METHODES_LECTURE:
        raise HTTPException(status_code=403, detail="Droits insuffisants : ce compte est en lecture seule")
    return acteur


def _acces_ouvert(db: Session) -> bool:
    """Développement sans clé ni compte : tout est permis, pour pouvoir démarrer."""
    if settings.is_production or settings.api_key:
        return False
    return db.query(m.Utilisateur.id_utilisateur).first() is None


def exiger_admin(acteur: Acteur = Depends(authentifier)) -> Acteur:
    if acteur.role != "admin":
        raise HTTPException(status_code=403, detail="Droits insuffisants : réservé aux administrateurs")
    return acteur
