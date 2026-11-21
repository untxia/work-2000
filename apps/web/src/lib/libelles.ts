/** Libellés affichés pour les valeurs de l'API. Doivent suivre apps/api/app/valeurs.py. */

import type {
  Canal,
  OrigineAffectation,
  StatutAffectation,
  StatutEnvoi,
  StatutMission,
  TypeDocument,
} from '../api/types'

export const LIBELLES_CANAL: Record<Canal, string> = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' }

export const CANAUX = Object.keys(LIBELLES_CANAL) as Canal[]

export const LIBELLES_STATUT: Record<StatutEnvoi, string> = {
  en_attente: 'En attente',
  envoye: 'Envoyé',
  lu: 'Lu',
  accepte: 'Accepté',
  rejete: 'Rejeté',
}

export const STATUTS = Object.keys(LIBELLES_STATUT) as StatutEnvoi[]

export const LIBELLES_STATUT_MISSION: Record<StatutMission, string> = {
  ajoutee: 'Ajoutée',
  en_cours: 'En cours',
  finie: 'Terminée',
  annulee: 'Annulée',
}

export const STATUTS_MISSION = Object.keys(LIBELLES_STATUT_MISSION) as StatutMission[]

/** Passages autorisés par l'API (apps/api/app/routers/missions.py, TRANSITIONS). */
export const TRANSITIONS_MISSION: Record<StatutMission, StatutMission[]> = {
  ajoutee: ['en_cours', 'finie', 'annulee'],
  en_cours: ['finie', 'annulee'],
  finie: [],
  annulee: [],
}

export const LIBELLES_STATUT_AFFECTATION: Record<StatutAffectation, string> = {
  propose: 'Proposée',
  valide: 'Validée',
  annule: 'Annulée',
}

export const LIBELLES_ORIGINE: Record<OrigineAffectation, string> = { manuel: 'Recruteur', agent: 'Agent IA' }

export const LIBELLES_DOCUMENT: Record<TypeDocument, string> = {
  piece_identite: "Pièce d'identité",
  justificatif_rib: 'Justificatif de RIB',
  attestation_secu: 'Attestation de sécurité sociale',
  permis_conduire: 'Permis de conduire',
  visite_medicale: 'Visite médicale',
  caces: 'CACES',
  habilitation_electrique: 'Habilitation électrique',
}

export const TYPES_DOCUMENT = Object.keys(LIBELLES_DOCUMENT) as TypeDocument[]

export const LIBELLES_DONNEE: Record<string, string> = { rib: 'RIB', numero_secu: 'Numéro de sécurité sociale' }

/** Valeurs de disponibilité reconnues par le scoring (texte libre côté API : voir matching_ia.scorer_disponibilite). */
export const DISPONIBILITES = ['indisponible', 'immédiat', 'sous 2 semaines']
