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
#: Comptes de l'agence (ils utilisent tout Vyra selon leur rôle).
ROLES_AGENCE = ("admin", "recruteur", "lecteur")
#: Comptes du personnel (intérimaires, candidats) : ils n'ont accès qu'à leur espace personnel (`/moi`).
ROLES_PERSONNEL = ("interimaire", "candidat")
ROLES = ROLES_AGENCE + ROLES_PERSONNEL
STATUTS_ENVOI = ("en_attente", "envoye", "lu", "accepte", "rejete")
STATUTS_MISSION = ("ajoutee", "en_cours", "finie", "annulee")
STATUTS_AFFECTATION = ("propose", "valide", "annule")
ORIGINES_AFFECTATION = ("manuel", "agent")
#: Qui a demandé la mission : l'agence, ou l'entreprise elle-même depuis son portail.
ORIGINES_MISSION = ("agence", "entreprise")
#: Pièces du dossier. Les trois premières sont requises (services/dossier.py) ; la visite médicale et les habilitations
#: (CACES, habilitation électrique) sont suivies par la veille de l'agent (date d'expiration, mission qui les exige).
TYPES_DOCUMENT = (
    "piece_identite",
    "justificatif_rib",
    "attestation_secu",
    "permis_conduire",
    "visite_medicale",
    "caces",
    "habilitation_electrique",
)
STATUTS_MESSAGE = ("a_valider", "envoye", "echec", "refuse")
#: Réponse de l'intérimaire à un créneau qu'on lui propose (« je suis là » ou « je ne peux pas »).
REPONSES_INTERIMAIRE = ("en_attente", "accepte", "refuse")
#: Contrôle d'une pièce par l'agence : celles déposées par la personne sont « à vérifier ».
VERIFICATIONS_DOCUMENT = ("verifie", "a_verifier", "refuse")
#: Qui a déclaré une indisponibilité.
ORIGINES_INDISPONIBILITE = ("agence", "interimaire")
#: Ce que l'agent apprend : une décision humaine (valider, refuser, absence) ou la réponse de la personne.
EVENEMENTS_APPRENTISSAGE = ("validee", "refusee", "absence", "reponse_acceptee", "reponse_refusee")
#: Retour de l'humain sur un constat de la veille de l'agent (services/vigilance.py).
AVIS_CONSTAT = ("utile", "inutile")
TYPES_DESTINATAIRE = ("candidat", "interimaire", "entreprise")
TYPES_OBLIGATION = ("dpae", "contrat_mission", "contrat_mise_a_disposition")
STATUTS_OBLIGATION = ("a_faire", "valide", "transmis", "annule")
STATUTS_CONTRAT = ("a_signer", "signe", "annule")
STATUTS_ACOMPTE = ("en_attente", "accordee", "refusee")
#: Motifs de recours au travail temporaire que l'agence peut choisir (libellés dans services/contrats.py).
MOTIFS_RECOURS = ("accroissement_activite", "remplacement", "saisonnier", "usage")
#: Documents que l'agence dépose dans le coffre-fort d'une personne (les contrats signés y apparaissent d'eux-mêmes).
CATEGORIES_COFFRE = ("bulletin_paie", "autre")
#: Relevé d'heures : saisi (par la personne ou l'agence), validé (par l'entreprise cliente ou l'agence) ou contesté
#: (à ressaisir). Seul un relevé validé sert à la paie.
STATUTS_RELEVE = ("saisi", "valide", "conteste")
#: Qui a saisi ou validé un relevé d'heures.
SAISISSEURS_RELEVE = ("interimaire", "agence")
VALIDEURS_RELEVE = ("client", "agence")

# Types utilisés dans les schémas de l'API : une valeur hors liste donne une erreur 422.
Canal = Literal[*CANAUX]
StatutEnvoi = Literal[*STATUTS_ENVOI]
StatutMission = Literal[*STATUTS_MISSION]
OrigineAffectation = Literal[*ORIGINES_AFFECTATION]
OrigineMission = Literal[*ORIGINES_MISSION]
StatutAffectation = Literal[*STATUTS_AFFECTATION]
TypeDocument = Literal[*TYPES_DOCUMENT]
StatutMessage = Literal[*STATUTS_MESSAGE]
Role = Literal[*ROLES]
RoleAgence = Literal[*ROLES_AGENCE]
StatutObligation = Literal[*STATUTS_OBLIGATION]
StatutContrat = Literal[*STATUTS_CONTRAT]
StatutAcompte = Literal[*STATUTS_ACOMPTE]
MotifRecours = Literal[*MOTIFS_RECOURS]
CategorieCoffre = Literal[*CATEGORIES_COFFRE]
ReponseInterimaire = Literal[*REPONSES_INTERIMAIRE]
VerificationDocument = Literal[*VERIFICATIONS_DOCUMENT]
TypeDestinataire = Literal[*TYPES_DESTINATAIRE]
StatutReleve = Literal[*STATUTS_RELEVE]


def en_liste(colonne: str, valeurs: tuple[str, ...], *, nullable: bool = False) -> str:
    """Condition SQL « colonne IN (...) » pour une contrainte CHECK."""
    condition = f"{colonne} IN ({','.join(repr(v) for v in valeurs)})"
    return f"{colonne} IS NULL OR {condition}" if nullable else condition
