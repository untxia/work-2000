"""Espace personnel : ce que la personne connectée peut voir et déposer, et les règles des pièces jointes.

Règles des fichiers déposés (les pièces d'identité sont sensibles) :
- PDF, JPEG ou PNG seulement, reconnus à leur contenu et non à l'extension annoncée par le navigateur ;
- 3 Mo au plus (la requête reste sous la limite de l'hébergeur) et 20 pièces au plus par personne ;
- jamais affichés dans une page : on ne les renvoie qu'en téléchargement, avec `nosniff` ;
- conservés chiffrés (voir `app/crypto.py`).

Limite connue : le fichier est dans la base de données, pas dans un stockage d'objets. Suffisant pour quelques pièces
par personne ; à déplacer si les volumes grandissent (voir « Pièges connus » d'ARCHITECTURE.md).
"""

import base64
import binascii
import re
from datetime import datetime

from app import models as m
from app.services import dossier

TAILLE_MAX = 3 * 1024 * 1024
DOCUMENTS_MAX = 20

SIGNATURES = (
    (b"%PDF", "application/pdf"),
    (b"\xff\xd8\xff", "image/jpeg"),
    (b"\x89PNG\r\n\x1a\n", "image/png"),
)
EXTENSIONS = {"application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png"}


class FichierInvalide(ValueError):
    """Le fichier déposé est refusé ; le message est destiné à la personne."""


def lire_fichier(contenu_base64: str) -> tuple[bytes, str]:
    """Octets et type du fichier, ou `FichierInvalide` (illisible, trop gros, mauvais format)."""
    if len(contenu_base64) > TAILLE_MAX * 4 // 3 + 8:  # inutile de décoder ce qui est déjà trop gros
        raise FichierInvalide(f"Fichier trop gros : {TAILLE_MAX // (1024 * 1024)} Mo au plus")
    try:
        octets = base64.b64decode(contenu_base64, validate=True)
    except (binascii.Error, ValueError) as e:
        raise FichierInvalide("Fichier illisible : réessayez avec un autre fichier") from e
    if not octets:
        raise FichierInvalide("Le fichier est vide")
    if len(octets) > TAILLE_MAX:
        raise FichierInvalide(f"Fichier trop gros : {TAILLE_MAX // (1024 * 1024)} Mo au plus")
    for signature, mime in SIGNATURES:
        if octets.startswith(signature):
            return octets, mime
    raise FichierInvalide("Format refusé : envoyez un PDF, une photo JPEG ou une image PNG")


def nom_de_fichier(nom: str, mime: str) -> str:
    """Nom sans chemin ni caractère de contrôle, de 100 caractères au plus, avec l'extension du vrai format."""
    simple = re.split(r"[\\/]", nom.strip())[-1]
    simple = re.sub(r"[\x00-\x1f\x7f\"]", "", simple)[:100].strip() or "piece"
    base = re.sub(r"\.[A-Za-z0-9]{1,5}$", "", simple) or "piece"
    return base + EXTENSIONS[mime]


def etat_des_documents(interimaire: m.Interimaire, maintenant: datetime | None = None) -> list[dict]:
    """Pour chaque pièce demandée : son état (manquant, à vérifier, vérifié, refusé, expiré) et le dernier dépôt."""
    maintenant = maintenant or datetime.now()
    requis = list(dossier.DOCUMENTS_REQUIS) + (["permis_conduire"] if interimaire.permis_conduire else [])
    resultat = []
    for type_document in requis:
        depots = sorted(
            (d for d in interimaire.documents if d.type_document == type_document),
            key=lambda d: (d.date_reception, d.id_document),
        )
        dernier = depots[-1] if depots else None
        if dernier is None:
            etat = "manquant"
        elif dernier.verification == "refuse":
            etat = "refuse"
        elif dernier.date_expiration is not None and dernier.date_expiration < maintenant:
            etat = "expire"
        else:
            etat = "a_verifier" if dernier.verification == "a_verifier" else "verifie"
        resultat.append({"type_document": type_document, "libelle": dossier.LIBELLES_DOCUMENTS[type_document], "etat": etat,
                         "id_document": dernier.id_document if dernier else None})
    return resultat


def a_completer(interimaire: m.Interimaire) -> list[dict]:
    """Ce qui manque au dossier, dans l'ordre où la personne peut le faire : données puis pièces."""
    elements = []
    for code in dossier.diagnostic(interimaire)["donnees_manquantes"]:
        elements.append({"code": code, "libelle": dossier.LIBELLES_DONNEES[code].capitalize(), "etat": "manquant"})
    for p in etat_des_documents(interimaire):
        if p["etat"] != "verifie":
            elements.append({"code": p["type_document"], "libelle": p["libelle"].capitalize(), "etat": p["etat"]})
    return elements
