"""Comptes utilisateurs : mots de passe, jetons de connexion et création du premier administrateur.

- Mots de passe : scrypt avec sel aléatoire (bibliothèque standard), jamais stockés en clair.
- Jetons : JWT signés (HS256) avec WORK2000_JWT_SECRET, durée JETON_DUREE_HEURES.
- Essais de connexion : après 5 échecs sur un même mail, les tentatives sont bloquées 15 minutes.
  Ce compteur est en mémoire : il vaut pour un seul processus (voir docs/ARCHITECTURE.md, pièges).

Premier administrateur, en ligne de commande :
    python -m app.services.comptes creer-admin --email prenom@exemple.fr --nom "Prénom Nom"
Le mot de passe est demandé (ou lu dans WORK2000_MOT_DE_PASSE_INITIAL).
"""

import argparse
import base64
import getpass
import hashlib
import hmac
import os
import secrets
import time
from datetime import datetime, timedelta, timezone

import jwt
from sqlalchemy.orm import Session

from app import models as m
from app.config import settings

LONGUEUR_MINIMALE = 10
_SCRYPT = {"n": 2**14, "r": 8, "p": 1, "dklen": 32}
_ESSAIS_MAX = 5
_BLOCAGE_SECONDES = 15 * 60

# email -> (nombre d'échecs, instant du dernier échec)
_echecs: dict[str, tuple[int, float]] = {}


class MotDePasseFaible(ValueError):
    pass


class CompteExistant(ValueError):
    pass


class ConnexionBloquee(Exception):
    """Trop d'échecs de connexion : nouvelle tentative possible plus tard."""


def hacher_mot_de_passe(mot_de_passe: str) -> str:
    sel = secrets.token_bytes(16)
    empreinte = hashlib.scrypt(mot_de_passe.encode(), salt=sel, **_SCRYPT)
    return "scrypt$" + base64.b64encode(sel).decode() + "$" + base64.b64encode(empreinte).decode()


def verifier_mot_de_passe(mot_de_passe: str, stocke: str) -> bool:
    try:
        _, sel_b64, empreinte_b64 = stocke.split("$")
        sel, attendu = base64.b64decode(sel_b64), base64.b64decode(empreinte_b64)
    except ValueError:
        return False
    calcule = hashlib.scrypt(mot_de_passe.encode(), salt=sel, **_SCRYPT)
    return hmac.compare_digest(calcule, attendu)


def verifier_robustesse(mot_de_passe: str) -> None:
    if len(mot_de_passe) < LONGUEUR_MINIMALE:
        raise MotDePasseFaible(f"Le mot de passe doit faire au moins {LONGUEUR_MINIMALE} caractères")


def creer_utilisateur(db: Session, *, email: str, nom: str, mot_de_passe: str, role: str) -> m.Utilisateur:
    verifier_robustesse(mot_de_passe)
    email = email.strip().lower()
    if db.query(m.Utilisateur).filter(m.Utilisateur.email == email).first():
        raise CompteExistant("Un compte existe déjà avec cet email")
    utilisateur = m.Utilisateur(
        email=email, nom=nom.strip(), role=role, mot_de_passe_hash=hacher_mot_de_passe(mot_de_passe)
    )
    db.add(utilisateur)
    db.commit()
    return utilisateur


def _bloque(email: str) -> bool:
    nombre, dernier = _echecs.get(email, (0, 0.0))
    return nombre >= _ESSAIS_MAX and time.monotonic() - dernier < _BLOCAGE_SECONDES


def authentifier(db: Session, email: str, mot_de_passe: str) -> m.Utilisateur | None:
    """Renvoie l'utilisateur si l'email et le mot de passe sont bons et le compte actif, sinon None."""
    email = email.strip().lower()
    if _bloque(email):
        raise ConnexionBloquee()
    utilisateur = db.query(m.Utilisateur).filter(m.Utilisateur.email == email).first()
    # Même coût de calcul que le compte existe ou non : pas d'indice sur les comptes existants.
    stocke = utilisateur.mot_de_passe_hash if utilisateur else hacher_mot_de_passe("inexistant")
    valide = verifier_mot_de_passe(mot_de_passe, stocke)
    if utilisateur is None or not valide or not utilisateur.actif:
        nombre, _ = _echecs.get(email, (0, 0.0))
        _echecs[email] = (nombre + 1, time.monotonic())
        return None
    _echecs.pop(email, None)
    utilisateur.derniere_connexion = datetime.now()
    db.commit()
    return utilisateur


def reinitialiser_essais() -> None:
    """Pour les tests."""
    _echecs.clear()


def _secret() -> str:
    if settings.jwt_secret:
        return settings.jwt_secret
    # Développement : secret propre au processus ; les jetons deviennent invalides au redémarrage.
    global _secret_ephemere
    if _secret_ephemere is None:
        _secret_ephemere = secrets.token_urlsafe(32)
    return _secret_ephemere


_secret_ephemere: str | None = None


def creer_jeton(utilisateur: m.Utilisateur) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=settings.jeton_duree_heures)
    return jwt.encode({"sub": str(utilisateur.id_utilisateur), "exp": expire}, _secret(), algorithm="HS256")


def lire_jeton(jeton: str) -> int | None:
    """Identifiant de l'utilisateur d'un jeton valide, ou None (invalide, expiré ou falsifié)."""
    try:
        charge = jwt.decode(jeton, _secret(), algorithms=["HS256"])
        return int(charge["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None


def main() -> None:
    parseur = argparse.ArgumentParser(description="Gestion des comptes")
    sous = parseur.add_subparsers(dest="commande", required=True)
    creer = sous.add_parser("creer-admin", help="crée un administrateur")
    creer.add_argument("--email", required=True)
    creer.add_argument("--nom", required=True)
    arguments = parseur.parse_args()

    from app.database import SessionLocal

    mot_de_passe = os.environ.get("WORK2000_MOT_DE_PASSE_INITIAL") or getpass.getpass("Mot de passe : ")
    with SessionLocal() as db:
        try:
            u = creer_utilisateur(db, email=arguments.email, nom=arguments.nom, mot_de_passe=mot_de_passe, role="admin")
        except (MotDePasseFaible, CompteExistant) as e:
            raise SystemExit(f"Erreur : {e}") from e
    print(f"Administrateur créé : {u.email}")


if __name__ == "__main__":
    main()
