import type { Canal, StatutEnvoi } from '../api/types'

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
