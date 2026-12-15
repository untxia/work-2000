"""Portail des entreprises utilisatrices : accès par lien secret, sans compte.

Pourquoi un lien et pas un compte : le chef de rayon d'un magasin n'a pas à retenir un mot de passe de plus, et
l'agence garde la main (durée limitée, révocation). Le lien porte un jeton aléatoire ; seule son empreinte est
stockée. Il est placé après le « # » de l'adresse : le navigateur ne l'envoie pas au serveur et il n'apparaît pas
dans les journaux d'accès.

Limites : quiconque possède le lien agit comme l'entreprise (comme avec n'importe quel lien secret) ; un lien
transféré à un tiers n'est détecté que par la liste des accès (dernier accès) et se révoque en un clic.
"""

import hashlib
import secrets
from datetime import timedelta

from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.services import comptes

#: Durée de vie d'un lien : assez longue pour ne pas harceler le magasin, assez courte pour qu'un oubli ne dure pas.
VALIDITE_JOURS = 90


def _empreinte(jeton: str) -> str:
    return hashlib.sha256(jeton.encode()).hexdigest()


def creer_acces(db: Session, entreprise: m.EntrepriseUtilisatrice, libelle: str | None) -> tuple[m.AccesEntreprise, str]:
    """Crée un accès et renvoie (accès, lien complet). Le lien n'est plus récupérable ensuite."""
    jeton = secrets.token_urlsafe(32)
    acces = m.AccesEntreprise(
        id_entreprise=entreprise.id_entreprise,
        empreinte=_empreinte(jeton),
        libelle=(libelle or "").strip() or None,
        expire_le=heure.maintenant() + timedelta(days=VALIDITE_JOURS),
    )
    db.add(acces)
    db.flush()
    base = comptes.base_des_liens() or ""
    return acces, f"{base}/portail#acces={jeton}"


def acces_valide(db: Session, jeton: str) -> m.AccesEntreprise | None:
    """L'accès correspondant au jeton s'il est actif (ni expiré ni révoqué), sinon `None`."""
    acces = db.query(m.AccesEntreprise).filter(m.AccesEntreprise.empreinte == _empreinte(jeton)).first()
    maintenant = heure.maintenant()
    if acces is None or acces.revoque_le is not None or acces.expire_le <= maintenant:
        return None
    return acces


def revoquer(acces: m.AccesEntreprise) -> None:
    if acces.revoque_le is None:
        acces.revoque_le = heure.maintenant()
