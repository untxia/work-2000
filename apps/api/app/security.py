"""Authentification et droits.

Quatre façons d'accéder à l'API, toutes par l'en-tête `Authorization: Bearer ...` :

- un **jeton de connexion** obtenu avec `POST /auth/connexion` (comptes utilisateurs, rôle du compte) ;
- la **clé de service** WORK2000_API_KEY, pour les automatismes (serveur MCP, scripts) : droits de recruteur ;
- un **lien d'accès d'entreprise** (`exiger_entreprise`, routes `/portail` seulement) : il n'ouvre que les données de
  son entreprise utilisatrice (services/portail.py) ;
- **aucune**, uniquement en développement tant qu'aucune clé ni aucun compte n'existe (accès ouvert).

Rôles de l'agence : `admin` (tout, comptes, suppression définitive), `recruteur` (lecture et écriture),
`lecteur` (lecture seule). Les routes réservées aux administrateurs ajoutent `Depends(exiger_admin)`.

Rôles du personnel (`interimaire`, `candidat`) : **cloisonnés**. `authentifier` (toutes les routes de l'agence) les
refuse ; seules `exiger_personne` (les routes `/moi`, qui ne servent que les données de la personne connectée) et
`authentifier_tout_compte` (profil et mot de passe) les acceptent. Une nouvelle route de l'agence est donc fermée
au personnel par défaut.
"""

import hmac
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.config import settings
from app.database import get_db
from app.services import comptes, portail
from app.valeurs import ROLES_PERSONNEL

METHODES_LECTURE = {"GET", "HEAD", "OPTIONS"}


@dataclass(frozen=True)
class Acteur:
    """Qui fait la requête : sert aux droits et à la traçabilité."""

    email: str
    nom: str
    role: str
    #: `jeton`, `cle_service` ou `acces_ouvert`.
    via: str
    #: Fiche liée à un compte du personnel (sinon `None`).
    id_interimaire: int | None = None
    id_candidat: int | None = None


def _non_authentifie(detail: str = "Authentification requise") -> HTTPException:
    return HTTPException(status_code=401, detail=detail)


def _acteur(request: Request, authorization: str | None, db: Session) -> Acteur:
    """Qui fait la requête, quel que soit son rôle (les routes décident ensuite qui elles acceptent)."""
    jeton = authorization[len("Bearer "):] if authorization and authorization.startswith("Bearer ") else ""

    if jeton and settings.api_key and hmac.compare_digest(jeton.encode(), settings.api_key.encode()):
        acteur = Acteur("service", "Clé de service", "recruteur", "cle_service")
    elif jeton:
        id_utilisateur = comptes.lire_jeton(jeton)
        utilisateur = db.get(m.Utilisateur, id_utilisateur) if id_utilisateur is not None else None
        if utilisateur is None or not utilisateur.actif:
            raise _non_authentifie("Session invalide ou expirée : reconnectez-vous")
        if utilisateur.role in ROLES_PERSONNEL and _fiche_supprimee(db, utilisateur):
            raise _non_authentifie("Session invalide ou expirée : reconnectez-vous")
        acteur = Acteur(
            utilisateur.email,
            utilisateur.nom,
            utilisateur.role,
            "jeton",
            utilisateur.id_interimaire,
            utilisateur.id_candidat,
        )
    elif _acces_ouvert(db):
        acteur = Acteur("developpement", "Accès ouvert", "admin", "acces_ouvert")
    else:
        raise _non_authentifie()

    if acteur.role == "lecteur" and request.method not in METHODES_LECTURE:
        raise HTTPException(status_code=403, detail="Droits insuffisants : ce compte est en lecture seule")
    return acteur


def authentifier(
    request: Request, authorization: str | None = Header(default=None), db: Session = Depends(get_db)
) -> Acteur:
    """Compte de l'agence : les routes de l'agence refusent le personnel."""
    acteur = _acteur(request, authorization, db)
    if acteur.role in ROLES_PERSONNEL:
        raise HTTPException(status_code=403, detail="Espace réservé à l'agence : utilisez votre espace personnel")
    return acteur


def authentifier_tout_compte(
    request: Request, authorization: str | None = Header(default=None), db: Session = Depends(get_db)
) -> Acteur:
    """N'importe quel compte (agence ou personnel) : profil et changement de mot de passe."""
    return _acteur(request, authorization, db)


def exiger_personne(
    request: Request, authorization: str | None = Header(default=None), db: Session = Depends(get_db)
) -> Acteur:
    """Compte du personnel seulement : les routes `/moi`, qui ne servent que les données de la personne connectée."""
    acteur = _acteur(request, authorization, db)
    if acteur.role not in ROLES_PERSONNEL:
        raise HTTPException(status_code=403, detail="Cet espace est réservé aux intérimaires et aux candidats")
    return acteur


def exiger_entreprise(authorization: str | None = Header(default=None), db: Session = Depends(get_db)) -> m.AccesEntreprise:
    """Lien d'accès d'une entreprise utilisatrice : les routes `/portail`, limitées aux données de cette entreprise."""
    jeton = authorization[len("Bearer "):] if authorization and authorization.startswith("Bearer ") else ""
    acces = portail.acces_valide(db, jeton) if jeton else None
    if acces is None:
        raise _non_authentifie("Lien d'accès invalide, expiré ou révoqué : demandez-en un nouveau à l'agence")
    acces.dernier_acces = heure.maintenant()
    db.commit()
    return acces


def _fiche_supprimee(db: Session, utilisateur: m.Utilisateur) -> bool:
    """Le compte d'une personne dont la fiche a été supprimée (RGPD) n'ouvre plus rien."""
    fiche = (
        db.get(m.Interimaire, utilisateur.id_interimaire)
        if utilisateur.id_interimaire is not None
        else db.get(m.Candidat, utilisateur.id_candidat)
    )
    return fiche is None or fiche.supprime_le is not None


def _acces_ouvert(db: Session) -> bool:
    """Accès sans connexion : en mode test (choisi exprès, même en production), ou en développement sans clé ni compte."""
    if settings.mode_test:
        return True
    if settings.is_production or settings.api_key:
        return False
    return db.query(m.Utilisateur.id_utilisateur).first() is None


def exiger_gestionnaire(acteur: Acteur = Depends(authentifier)) -> Acteur:
    """Administrateur ou recruteur : ce qu'un compte en lecture seule ne doit pas obtenir (pièces d'identité déchiffrées)."""
    if acteur.role not in ("admin", "recruteur"):
        raise HTTPException(status_code=403, detail="Droits insuffisants : réservé aux administrateurs et recruteurs")
    return acteur


def exiger_admin(acteur: Acteur = Depends(authentifier)) -> Acteur:
    if acteur.role != "admin":
        raise HTTPException(status_code=403, detail="Droits insuffisants : réservé aux administrateurs")
    return acteur
