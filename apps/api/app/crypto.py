"""Chiffrement des champs sensibles (RIB, numéro de sécurité sociale).

Le secret WORK2000_ENCRYPTION_KEY est transformé en clé Fernet (AES-128-CBC + HMAC).
Perdre ce secret rend les données illisibles : le sauvegarder à part de la base.
Changer le secret rend les valeurs déjà enregistrées illisibles ; la rotation de clé
(plusieurs clés actives) n'est pas implémentée.
"""

import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy import Text
from sqlalchemy.types import TypeDecorator

from app.config import settings


class CleChiffrementManquante(RuntimeError):
    """WORK2000_ENCRYPTION_KEY n'est pas définie alors qu'une donnée sensible est lue ou écrite."""


def _cle() -> str | None:
    return settings.encryption_key


def _fernet() -> Fernet:
    secret = _cle()
    if not secret:
        raise CleChiffrementManquante("WORK2000_ENCRYPTION_KEY n'est pas définie")
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest()))


class DonneeIllisible(RuntimeError):
    """La valeur stockée ne peut pas être déchiffrée avec la clé actuelle."""


class EncryptedString(TypeDecorator):
    """Texte chiffré en base, en clair côté application."""

    impl = Text
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        return _fernet().encrypt(value.encode()).decode()

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        try:
            return _fernet().decrypt(value.encode()).decode()
        except InvalidToken as e:
            raise DonneeIllisible("Donnée chiffrée illisible : la clé de chiffrement a changé") from e


def chiffrer_octets(contenu: bytes) -> bytes:
    """Fichier chiffré avec la même clé que le RIB et le numéro de sécu (pièces d'identité déposées en ligne)."""
    return _fernet().encrypt(contenu)


def dechiffrer_octets(contenu: bytes) -> bytes:
    try:
        return _fernet().decrypt(contenu)
    except InvalidToken as e:
        raise DonneeIllisible("Fichier illisible : la clé de chiffrement a changé") from e
