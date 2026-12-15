"""Comptes utilisateurs : mots de passe, jetons de connexion et création du premier administrateur.

- Mots de passe : scrypt avec sel aléatoire (bibliothèque standard), jamais stockés en clair.
- Jetons : JWT signés (HS256) avec WORK2000_JWT_SECRET, durée JETON_DUREE_HEURES.
- Essais de connexion : après 5 échecs sur un même mail, les tentatives sont bloquées 15 minutes.
  Ce compteur est en mémoire : il vaut pour un seul processus (voir docs/ARCHITECTURE.md, pièges).
- Mot de passe oublié : un lien envoyé par mail, valable une heure et utilisable une seule fois (il est lié à
  l'empreinte du mot de passe actuel : le changer l'invalide). Au plus 3 demandes par heure et par mail, compteur
  en mémoire comme celui des connexions. La réponse à la demande ne dit jamais si le compte existe.

Premier administrateur, en ligne de commande :
    python -m app.services.comptes creer-admin --email prenom@exemple.fr --nom "Prénom Nom"
Le mot de passe est demandé (ou lu dans WORK2000_MOT_DE_PASSE_INITIAL).
"""

import argparse
import base64
import getpass
import hashlib
import hmac
import logging
import os
import secrets
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

import jwt
from sqlalchemy.orm import Session

from app import heure
from app import models as m
from app.config import settings
from app.services import fournisseurs

logger = logging.getLogger(__name__)

LONGUEUR_MINIMALE = 10
DUREE_LIEN_REINITIALISATION = timedelta(hours=1)
#: Un lien d'invitation laisse le temps de lire le message et de créer son mot de passe.
DUREE_INVITATION = timedelta(days=7)
_DEMANDES_MAX = 3
_FENETRE_DEMANDES_SECONDES = 3600
#: Adresse de l'interface en développement, quand APP_URL_PUBLIQUE n'est pas définie.
_URL_DEVELOPPEMENT = "http://localhost:5180"
_SCRYPT = {"n": 2**14, "r": 8, "p": 1, "dklen": 32}
_ESSAIS_MAX = 5
_BLOCAGE_SECONDES = 15 * 60

# email -> (nombre d'échecs, instant du dernier échec)
_echecs: dict[str, tuple[int, float]] = {}
# email -> instants des demandes de réinitialisation récentes
_demandes: dict[str, list[float]] = {}


class MotDePasseFaible(ValueError):
    pass


class CompteExistant(ValueError):
    pass


class ConnexionBloquee(Exception):
    """Trop d'échecs de connexion : nouvelle tentative possible plus tard."""


class LienInvalide(Exception):
    """Lien de réinitialisation falsifié, expiré, déjà utilisé, ou compte désactivé."""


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
    utilisateur.derniere_connexion = heure.maintenant()
    db.commit()
    return utilisateur


def reinitialiser_essais() -> None:
    """Pour les tests."""
    _echecs.clear()
    _demandes.clear()


def secret() -> str:
    """Secret du serveur, dont dérivent les clés de jetons, de liens et de codes de signature."""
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
    return jwt.encode({"sub": str(utilisateur.id_utilisateur), "exp": expire}, secret(), algorithm="HS256")


def lire_jeton(jeton: str) -> int | None:
    """Identifiant de l'utilisateur d'un jeton valide, ou None (invalide, expiré ou falsifié)."""
    try:
        charge = jwt.decode(jeton, secret(), algorithms=["HS256"])
        return int(charge["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None


def _cle_liens() -> str:
    """Clé propre aux liens de réinitialisation : un jeton de connexion ne peut pas servir de lien, ni l'inverse."""
    return hmac.new(secret().encode(), b"reinitialisation", hashlib.sha256).hexdigest()


def _empreinte(utilisateur: m.Utilisateur) -> str:
    """Change dès que le mot de passe change : un lien déjà utilisé ne sert plus."""
    return hashlib.sha256(utilisateur.mot_de_passe_hash.encode()).hexdigest()[:16]


def creer_lien_reinitialisation(utilisateur: m.Utilisateur, duree: timedelta = DUREE_LIEN_REINITIALISATION) -> str:
    expire = datetime.now(timezone.utc) + duree
    charge = {"sub": str(utilisateur.id_utilisateur), "exp": expire, "e": _empreinte(utilisateur)}
    return jwt.encode(charge, _cle_liens(), algorithm="HS256")


def _utilisateur_du_lien(db: Session, jeton: str) -> m.Utilisateur:
    try:
        charge = jwt.decode(jeton, _cle_liens(), algorithms=["HS256"])
        id_utilisateur, empreinte = int(charge["sub"]), str(charge["e"])
    except (jwt.PyJWTError, KeyError, ValueError) as e:
        raise LienInvalide() from e
    utilisateur = db.get(m.Utilisateur, id_utilisateur)
    if utilisateur is None or not utilisateur.actif or not hmac.compare_digest(empreinte, _empreinte(utilisateur)):
        raise LienInvalide()
    return utilisateur


def base_des_liens() -> str | None:
    """Adresse de l'interface pour les liens envoyés (sans « / » final) ; `None` si elle n'est pas connue."""
    base = settings.url_publique or (None if settings.is_production else _URL_DEVELOPPEMENT)
    return base.rstrip("/") if base else None


def demander_reinitialisation(db: Session, email: str) -> None:
    """Envoie le lien de réinitialisation si le compte existe et est actif ; ne dit jamais rien d'autre.

    Rien ne distingue un compte inconnu, une demande trop fréquente ou un mail qui ne part pas : l'appelant répond
    toujours la même chose. Les échecs d'envoi sont seulement journalisés (sans le lien).
    """
    email = email.strip().lower()
    maintenant = time.monotonic()
    recentes = [t for t in _demandes.get(email, []) if maintenant - t < _FENETRE_DEMANDES_SECONDES]
    _demandes[email] = recentes + [maintenant]
    if len(recentes) >= _DEMANDES_MAX:
        return
    utilisateur = db.query(m.Utilisateur).filter(m.Utilisateur.email == email).first()
    if utilisateur is None or not utilisateur.actif:
        return
    base = base_des_liens()
    if base is None:
        logger.warning("Mot de passe oublié : APP_URL_PUBLIQUE n'est pas définie, aucun lien n'a pu être envoyé")
        return
    lien = f"{base}/reinitialiser?jeton={creer_lien_reinitialisation(utilisateur)}"
    texte = (
        f"Bonjour {utilisateur.nom},\n\n"
        "Vous avez demandé à réinitialiser votre mot de passe Vyra. Ouvrez ce lien pour en choisir un nouveau "
        "(il est valable une heure et ne sert qu'une fois) :\n\n"
        f"{lien}\n\n"
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe ne change pas."
    )
    try:
        objet = "Réinitialisation de votre mot de passe Vyra"
        fournisseurs.fournisseur_pour("email").envoyer("email", utilisateur.email, objet, texte)
    except fournisseurs.ErreurEnvoi as e:
        logger.warning("Mot de passe oublié : le mail n'a pas pu partir (%s)", e)


def reinitialiser_mot_de_passe(db: Session, jeton: str, nouveau: str) -> None:
    """Change le mot de passe grâce au lien reçu. Lien valide mais mot de passe trop faible : le lien reste utilisable."""
    utilisateur = _utilisateur_du_lien(db, jeton)
    verifier_robustesse(nouveau)
    utilisateur.mot_de_passe_hash = hacher_mot_de_passe(nouveau)
    _echecs.pop(utilisateur.email, None)  # un compte bloqué par des échecs est libéré
    db.commit()


@dataclass(frozen=True)
class Invitation:
    utilisateur: m.Utilisateur
    #: Lien pour créer son mot de passe (absolu si l'adresse publique est connue, sinon « /reinitialiser?jeton=... ») ;
    #: `None` si le compte a déjà servi (le lien part alors seulement par mail).
    lien: str | None
    cree: bool
    mail_envoye: bool
    #: Pourquoi aucun mail n'est parti (consentement absent, pas de fournisseur…) ; `None` si le mail est parti.
    raison_mail: str | None


def _compte_de(db: Session, personne: m.Interimaire | m.Candidat) -> m.Utilisateur | None:
    if isinstance(personne, m.Interimaire):
        return db.query(m.Utilisateur).filter(m.Utilisateur.id_interimaire == personne.id_interimaire).first()
    return db.query(m.Utilisateur).filter(m.Utilisateur.id_candidat == personne.id_candidat).first()


def compte_de(db: Session, personne: m.Interimaire | m.Candidat) -> m.Utilisateur | None:
    """Compte d'espace personnel de cette personne, s'il existe."""
    return _compte_de(db, personne)


def inviter(db: Session, personne: m.Interimaire | m.Candidat) -> Invitation:
    """Invite une personne à créer son espace personnel : crée son compte (sans mot de passe utilisable) et un lien
    de 7 jours pour en choisir un ; envoie ce lien par mail si le consentement et un fournisseur le permettent.

    Réinviter une personne qui a déjà un compte donne un nouveau lien (l'ancien reste valable jusqu'à son expiration
    tant que le mot de passe n'a pas changé). Le lien n'est rendu à l'agence que si le compte n'a jamais servi : une fois
    la personne connectée, le lien (qui permet de changer son mot de passe) part seulement par mail, pour qu'un membre de
    l'agence ne puisse pas prendre la place de la personne.
    """
    utilisateur = _compte_de(db, personne)
    cree = utilisateur is None
    if utilisateur is None:
        email = personne.email.strip().lower()
        if db.query(m.Utilisateur).filter(m.Utilisateur.email == email).first():
            raise CompteExistant("Un compte existe déjà avec cet email")
        est_interimaire = isinstance(personne, m.Interimaire)
        utilisateur = m.Utilisateur(
            email=email,
            nom=f"{personne.prenom} {personne.nom}",
            role="interimaire" if est_interimaire else "candidat",
            mot_de_passe_hash=hacher_mot_de_passe(secrets.token_urlsafe(32)),  # inutilisable : la personne choisit le sien
            id_interimaire=personne.id_interimaire if est_interimaire else None,
            id_candidat=None if est_interimaire else personne.id_candidat,
        )
        db.add(utilisateur)
        db.commit()
    jeton = creer_lien_reinitialisation(utilisateur, DUREE_INVITATION)
    chemin = f"/reinitialiser?jeton={jeton}"
    base = base_des_liens()
    lien = f"{base}{chemin}" if base else chemin
    envoye, raison = _envoyer_invitation(personne, utilisateur, lien if base else None)
    return Invitation(utilisateur, lien if utilisateur.derniere_connexion is None else None, cree, envoye, raison)


def _envoyer_invitation(
    personne: m.Interimaire | m.Candidat, utilisateur: m.Utilisateur, lien: str | None
) -> tuple[bool, str | None]:
    consentement = personne.consentement_contact if isinstance(personne, m.Interimaire) else personne.consentement_envoi
    if not consentement:
        return False, "Consentement de contact absent : transmettez le lien vous-même"
    if lien is None:
        return False, "Adresse publique non configurée (APP_URL_PUBLIQUE) : transmettez le lien vous-même"
    texte = (
        f"Bonjour {personne.prenom},\n\n"
        "Votre agence vous invite à créer votre espace personnel Vyra : vous pourrez y déposer vos pièces, voir votre "
        "planning et déclarer vos absences. Ouvrez ce lien pour choisir votre mot de passe (valable 7 jours) :\n\n"
        f"{lien}\n\n"
        "Si vous ne connaissez pas cette agence, ignorez ce message."
    )
    try:
        fournisseurs.fournisseur_pour("email").envoyer("email", utilisateur.email, "Votre espace personnel Vyra", texte)
    except fournisseurs.ErreurEnvoi as e:
        return False, str(e)
    return True, None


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
