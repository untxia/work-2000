"""Complétude du dossier d'un intérimaire : données et pièces manquantes.

Alimente l'alerte « pièce manquante » du schéma fonctionnel (docs/SCHEMA_FONCTIONNEL.md).
"""

from datetime import datetime

from app import heure
from app import models as m

DOCUMENTS_REQUIS = ("piece_identite", "justificatif_rib", "attestation_secu")

# Libellés lisibles utilisés dans les alertes affichées à l'utilisateur.
LIBELLES_DONNEES = {"rib": "RIB", "numero_secu": "numéro de sécurité sociale"}
LIBELLES_DOCUMENTS = {
    "piece_identite": "pièce d'identité",
    "justificatif_rib": "justificatif de RIB",
    "attestation_secu": "attestation de sécurité sociale",
    "permis_conduire": "permis de conduire",
    "visite_medicale": "visite médicale",
    "caces": "CACES",
    "habilitation_electrique": "habilitation électrique",
}


def pieces_requises(interimaire: m.Interimaire) -> list[str]:
    """Pièces exigées pour un dossier complet (le permis seulement si la personne en déclare un)."""
    return list(DOCUMENTS_REQUIS) + (["permis_conduire"] if interimaire.permis_conduire else [])


def dernier_depot(interimaire: m.Interimaire, type_document: str) -> m.DocumentInterimaire | None:
    """Le dépôt le plus récent d'un type de pièce : c'est lui qui compte (une pièce remplacée ne compte plus)."""
    depots = [d for d in interimaire.documents if d.type_document == type_document]
    return max(depots, key=lambda d: (d.date_reception, d.id_document), default=None)


def etat_piece(interimaire: m.Interimaire, type_document: str, maintenant: datetime) -> str:
    """`manquant`, `refuse` (à redéposer), `expire`, `a_verifier` (déposée, pas encore contrôlée) ou `verifie`.

    Seule une pièce contrôlée par l'agence (`verifie`) et non expirée rend le dossier complet : un dépôt de la
    personne ne suffit pas tant qu'il n'a pas été vérifié.
    """
    dernier = dernier_depot(interimaire, type_document)
    if dernier is None:
        return "manquant"
    if dernier.verification == "refuse":
        return "refuse"
    if dernier.date_expiration is not None and dernier.date_expiration < maintenant:
        return "expire"
    return dernier.verification


def diagnostic(interimaire: m.Interimaire, maintenant: datetime | None = None) -> dict:
    maintenant = maintenant or heure.maintenant()

    donnees_manquantes = []
    if not interimaire.rib:
        donnees_manquantes.append("rib")
    if not interimaire.numero_secu:
        donnees_manquantes.append("numero_secu")

    etats = {t: etat_piece(interimaire, t, maintenant) for t in pieces_requises(interimaire)}
    par_etat = lambda e: [t for t, x in etats.items() if x == e]  # noqa: E731
    return {
        "complet": not donnees_manquantes and all(x == "verifie" for x in etats.values()),
        "donnees_manquantes": donnees_manquantes,
        "documents_manquants": par_etat("manquant"),
        "documents_expires": par_etat("expire"),
        "documents_refuses": par_etat("refuse"),
        "documents_a_verifier": par_etat("a_verifier"),
    }


def manques(interimaire: m.Interimaire, maintenant: datetime | None = None) -> list[str]:
    """Ce qui manque au dossier, en phrases : données, pièces manquantes, expirées, refusées ou à vérifier."""
    d = diagnostic(interimaire, maintenant)
    texte = [f"Donnée manquante : {LIBELLES_DONNEES[n]}" for n in d["donnees_manquantes"]]
    texte += [f"Pièce manquante : {LIBELLES_DOCUMENTS[n]}" for n in d["documents_manquants"]]
    texte += [f"Pièce expirée : {LIBELLES_DOCUMENTS[n]}" for n in d["documents_expires"]]
    texte += [f"Pièce refusée, à redéposer : {LIBELLES_DOCUMENTS[n]}" for n in d["documents_refuses"]]
    texte += [f"Pièce à vérifier : {LIBELLES_DOCUMENTS[n]}" for n in d["documents_a_verifier"]]
    return texte


def alertes(interimaire: m.Interimaire) -> list[str]:
    """Phrases lisibles pour l'utilisateur qui valide une affectation."""
    consentement = [] if interimaire.consentement_contact else ["Consentement de contact absent"]
    return consentement + manques(interimaire)
