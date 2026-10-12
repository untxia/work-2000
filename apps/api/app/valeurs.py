"""Listes de valeurs autorisées : source unique pour la base, l'API et les tests.

Pour ajouter une valeur (un canal, un statut, un type de pièce) :
1. l'ajouter au tuple ci-dessous : l'API (type `Literal`) et les contraintes
   CHECK des modèles la prennent en compte ;
2. écrire une migration Alembic qui recrée la contrainte CHECK concernée
   (les migrations déjà appliquées ne se modifient pas) ;
3. mettre à jour docs/DICTIONNAIRE_DONNEES.md.
"""

from typing import Literal

CANAUX = ("email", "sms", "whatsapp")
ROLES = ("admin", "recruteur", "lecteur")
STATUTS_ENVOI = ("en_attente", "envoye", "lu", "accepte", "rejete")
STATUTS_MISSION = ("ajoutee", "en_cours", "finie", "annulee")
STATUTS_AFFECTATION = ("propose", "valide", "annule")
ORIGINES_AFFECTATION = ("manuel", "agent")
TYPES_DOCUMENT = ("piece_identite", "justificatif_rib", "attestation_secu", "permis_conduire")
STATUTS_MESSAGE = ("a_valider", "envoye", "echec", "refuse")
TYPES_DESTINATAIRE = ("candidat", "interimaire", "entreprise")
TYPES_OBLIGATION = ("dpae", "contrat_mission", "contrat_mise_a_disposition")
STATUTS_OBLIGATION = ("a_faire", "valide", "transmis", "annule")

# Types utilisés dans les schémas de l'API : une valeur hors liste donne une erreur 422.
Canal = Literal[*CANAUX]
StatutEnvoi = Literal[*STATUTS_ENVOI]
StatutMission = Literal[*STATUTS_MISSION]
OrigineAffectation = Literal[*ORIGINES_AFFECTATION]
StatutAffectation = Literal[*STATUTS_AFFECTATION]
TypeDocument = Literal[*TYPES_DOCUMENT]
StatutMessage = Literal[*STATUTS_MESSAGE]
Role = Literal[*ROLES]
StatutObligation = Literal[*STATUTS_OBLIGATION]
TypeDestinataire = Literal[*TYPES_DESTINATAIRE]


def en_liste(colonne: str, valeurs: tuple[str, ...], *, nullable: bool = False) -> str:
    """Condition SQL « colonne IN (...) » pour une contrainte CHECK."""
    condition = f"{colonne} IN ({','.join(repr(v) for v in valeurs)})"
    return f"{colonne} IS NULL OR {condition}" if nullable else condition
