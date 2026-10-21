"""Validation des identifiants sensibles (IBAN, numéro de sécurité sociale)."""

import re
from datetime import timezone


def normaliser(valeur: str) -> str:
    return re.sub(r"[\s.-]", "", valeur).upper()


def iban_valide(valeur: str) -> bool:
    """IBAN : forme, puis contrôle modulo 97 (norme ISO 13616)."""
    v = normaliser(valeur)
    if not re.fullmatch(r"[A-Z]{2}\d{2}[A-Z0-9]{11,30}", v):
        return False
    rearrange = v[4:] + v[:4]
    return int("".join(str(int(c, 36)) for c in rearrange)) % 97 == 1


def cle_nir(corps: str) -> int:
    """Clé de contrôle d'un numéro de sécu à partir de ses 13 premiers caractères (Corse : 2A, 2B)."""
    chiffres = corps.replace("2A", "19").replace("2B", "18")
    return 97 - int(chiffres) % 97


def nir_valide(valeur: str) -> bool:
    v = normaliser(valeur)
    if not re.fullmatch(r"[1-478]\d{4}(\d{2}|2A|2B)\d{6}\d{2}", v):
        return False
    return cle_nir(v[:13]) == int(v[13:])


def masquer(valeur: str | None, visibles: int = 4) -> str | None:
    """« **** 1234 » : jamais la valeur complète dans les réponses de l'API."""
    if not valeur:
        return None
    return "**** " + valeur[-visibles:]


def naif(dt):
    """Datetime sans fuseau, en UTC : la base stocke des dates naïves."""
    if dt.tzinfo is not None:
        dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


def rib_ou_erreur(valeur: str | None) -> str | None:
    """IBAN normalisé, `None` si absent ; `ValueError` (message prêt à afficher) s'il est incorrect."""
    if valeur is None:
        return None
    if not iban_valide(valeur):
        raise ValueError("RIB invalide : l'IBAN est incorrect")
    return normaliser(valeur)


def secu_ou_erreur(valeur: str | None) -> str | None:
    """Numéro de sécurité sociale normalisé, `None` si absent ; `ValueError` s'il est incorrect."""
    if valeur is None:
        return None
    if not nir_valide(valeur):
        raise ValueError("Numéro de sécurité sociale invalide")
    return normaliser(valeur)
