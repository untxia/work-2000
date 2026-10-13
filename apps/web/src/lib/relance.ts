import type { Message } from '../api/messages'

/** Au bout de combien de jours sans réponse un message envoyé est à relancer. */
export const RELANCE_APRES_JOURS = 3

const JOUR_MS = 86_400_000

/** Nombre de jours entiers depuis l'envoi ; `null` si le message n'est pas parti. */
export function joursDepuisEnvoi(message: Pick<Message, 'envoye_le'>, maintenant = new Date()): number | null {
  if (!message.envoye_le) return null
  return Math.floor((maintenant.getTime() - new Date(message.envoye_le).getTime()) / JOUR_MS)
}

/**
 * Un message envoyé reste sans réponse depuis `RELANCE_APRES_JOURS` jours ou plus.
 * La réponse est marquée à la main (aucun canal entrant n'est branché), voir ARCHITECTURE.md.
 */
export function aRelancer(message: Pick<Message, 'statut' | 'envoye_le' | 'reponse_le'>, maintenant = new Date()): boolean {
  if (message.statut !== 'envoye' || message.reponse_le) return false
  const jours = joursDepuisEnvoi(message, maintenant)
  return jours !== null && jours >= RELANCE_APRES_JOURS
}
