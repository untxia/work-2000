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
from datetime import datetime, timezone
from urllib.parse import quote

from fastapi import Response

from app import crypto, heure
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


def reponse_fichier(doc: m.DocumentInterimaire) -> Response:
    """Le fichier déchiffré, en téléchargement seulement (jamais affiché dans une page ni gardé en cache).

    Le nom est donné deux fois : en ASCII pour les anciens navigateurs, et en UTF-8 (RFC 5987) pour garder les accents ;
    un nom en écriture non latine faisait sinon échouer la réponse.
    """
    nom = doc.nom_fichier or "piece"
    ascii_seul = re.sub(r"[^A-Za-z0-9._ -]", "_", nom) or "piece"
    return Response(
        content=crypto.dechiffrer_octets(doc.contenu),
        media_type=doc.type_mime or "application/octet-stream",
        headers={
            "Content-Disposition": f"attachment; filename=\"{ascii_seul}\"; filename*=UTF-8''{quote(nom)}",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


def etat_des_documents(interimaire: m.Interimaire, maintenant: datetime | None = None) -> list[dict]:
    """Pour chaque pièce demandée : son état (règle de services/dossier.py) et son dernier dépôt."""
    maintenant = maintenant or heure.maintenant()
    resultat = []
    for type_document in dossier.pieces_requises(interimaire):
        dernier = dossier.dernier_depot(interimaire, type_document)
        resultat.append({
            "type_document": type_document,
            "libelle": dossier.LIBELLES_DOCUMENTS[type_document],
            "etat": dossier.etat_piece(interimaire, type_document, maintenant),
            "id_document": dernier.id_document if dernier else None,
        })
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


def lien_itineraire(adresse: str | None, localisation: str) -> str:
    """Lien qui ouvre l'itinéraire vers le lieu de mission dans l'application de cartes du téléphone."""
    destination = quote(adresse or localisation)
    return f"https://www.google.com/maps/dir/?api=1&destination={destination}"


def _echapper_ics(texte: str) -> str:
    """Échappement des valeurs texte d'un agenda (RFC 5545 §3.3.11)."""
    return texte.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\r", "").replace("\n", "\\n")


def _plier_ics(ligne: str) -> list[str]:
    """Une ligne d'agenda fait 75 octets au plus ; la suite commence par une espace (RFC 5545 §3.1)."""
    morceaux, courant = [], ""
    for caractere in ligne:
        limite = 75 if not morceaux else 74  # la ligne de suite perd un octet pour l'espace initiale
        if len((courant + caractere).encode()) > limite:
            morceaux.append(courant)
            courant = caractere
        else:
            courant += caractere
    morceaux.append(courant)
    return [morceaux[0]] + [" " + suite for suite in morceaux[1:]]


def agenda_ics(creneaux: list[m.Affectation], maintenant: datetime) -> str:
    """Agenda iCalendar des créneaux (à importer dans le calendrier du téléphone).

    Les heures sont écrites « flottantes » (sans fuseau) : l'agenda les affiche à l'heure locale de la personne, ce qui
    est juste pour qui travaille en France. C'est un export ponctuel : il ne se met pas à jour tout seul.
    """
    horodatage = maintenant.replace(tzinfo=heure.PARIS).astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lignes = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Vyra//Planning//FR", "CALSCALE:GREGORIAN"]
    for a in creneaux:
        lieu = a.mission.entreprise.adresse or a.mission.localisation
        lignes += [
            "BEGIN:VEVENT",
            f"UID:affectation-{a.id_affectation}@vyra",
            f"DTSTAMP:{horodatage}",
            f"DTSTART:{a.debut:%Y%m%dT%H%M%S}",
            f"DTEND:{a.fin:%Y%m%dT%H%M%S}",
            f"SUMMARY:{_echapper_ics(f'{a.mission.metier} - {a.mission.entreprise.nom}')}",
            f"LOCATION:{_echapper_ics(lieu)}",
            "END:VEVENT",
        ]
    lignes.append("END:VCALENDAR")
    return "\r\n".join(plie for ligne in lignes for plie in _plier_ics(ligne)) + "\r\n"
