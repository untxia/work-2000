"""Complétude du dossier d'un intérimaire : données et pièces manquantes.

Alimente l'alerte « pièce manquante » du schéma fonctionnel (docs/SCHEMA_FONCTIONNEL.md).
"""

from datetime import datetime

from app import models as m

DOCUMENTS_REQUIS = ("piece_identite", "justificatif_rib", "attestation_secu")

# Libellés lisibles utilisés dans les alertes affichées à l'utilisateur.
LIBELLES_DONNEES = {"rib": "RIB", "numero_secu": "numéro de sécurité sociale"}
LIBELLES_DOCUMENTS = {
    "piece_identite": "pièce d'identité",
    "justificatif_rib": "justificatif de RIB",
    "attestation_secu": "attestation de sécurité sociale",
    "permis_conduire": "permis de conduire",
}


def diagnostic(interimaire: m.Interimaire, maintenant: datetime | None = None) -> dict:
    maintenant = maintenant or datetime.now()

    donnees_manquantes = []
    if not interimaire.rib:
        donnees_manquantes.append("rib")
    if not interimaire.numero_secu:
        donnees_manquantes.append("numero_secu")

    requis = list(DOCUMENTS_REQUIS)
    if interimaire.permis_conduire:
        requis.append("permis_conduire")

    valides = {
        d.type_document
        for d in interimaire.documents
        if d.date_expiration is None or d.date_expiration >= maintenant
    }
    fournis = {d.type_document for d in interimaire.documents}
    documents_expires = [t for t in requis if t in fournis and t not in valides]
    documents_manquants = [t for t in requis if t not in fournis]

    return {
        "complet": not (donnees_manquantes or documents_manquants or documents_expires),
        "donnees_manquantes": donnees_manquantes,
        "documents_manquants": documents_manquants,
        "documents_expires": documents_expires,
    }


def alertes(interimaire: m.Interimaire) -> list[str]:
    """Phrases lisibles pour l'utilisateur qui valide une affectation."""
    d = diagnostic(interimaire)
    texte = []
    if not interimaire.consentement_contact:
        texte.append("Consentement de contact absent")
    texte += [f"Donnée manquante : {LIBELLES_DONNEES[n]}" for n in d["donnees_manquantes"]]
    texte += [f"Pièce manquante : {LIBELLES_DOCUMENTS[n]}" for n in d["documents_manquants"]]
    texte += [f"Pièce expirée : {LIBELLES_DOCUMENTS[n]}" for n in d["documents_expires"]]
    return texte
