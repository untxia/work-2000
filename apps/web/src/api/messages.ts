import { requete } from './client'
import type { Canal } from './types'

export type StatutMessage = 'a_valider' | 'envoye' | 'echec' | 'refuse'
export type TypeDestinataire = 'candidat' | 'interimaire' | 'entreprise'

export interface Message {
  id_message: number
  id_envoi: number | null
  destinataire_type: TypeDestinataire
  destinataire_id: number
  destinataire_nom: string
  template_id: string | null
  canal: Canal
  objet: string | null
  contenu: string
  statut: StatutMessage
  /** Raison de l'échec, quand le statut est `echec`. */
  erreur: string | null
  fournisseur: string | null
  cree_le: string
  envoye_le: string | null
}

export interface Modele {
  id: string
  libelle: string
  /** Variables à saisir ; le nom et le prénom du destinataire sont remplis automatiquement. */
  variables: string[]
}

export interface ConfigurationMessagerie {
  fournisseur: 'aucun' | 'journal' | 'smtp'
  canaux: Canal[]
}

export interface NouveauMessage {
  destinataires: { type: TypeDestinataire; id: number }[]
  modele?: string
  variables?: Record<string, string>
  contenu?: string
  objet?: string
  canal?: Canal
}

export const configurationMessagerie = () => requete<ConfigurationMessagerie>('/messages/configuration')

export const listerModeles = () => requete<Modele[]>('/messages/modeles')

export const listerMessages = (statut?: StatutMessage) =>
  requete<Message[]>('/messages/', { params: { statut, limit: 100 } })

export const preparerMessages = (message: NouveauMessage) =>
  requete<Message[]>('/messages/', { method: 'POST', body: message })

export const modifierMessage = (id: number, modification: { contenu?: string; objet?: string; canal?: Canal }) =>
  requete<Message>(`/messages/${id}`, { method: 'PATCH', body: modification })

export const validerMessage = (id: number) => requete<Message>(`/messages/${id}/valider`, { method: 'POST' })

export const refuserMessage = (id: number) => requete<Message>(`/messages/${id}/refuser`, { method: 'POST' })

export const validerLot = (ids: number[]) =>
  requete<Message[]>('/messages/valider-lot', { method: 'POST', body: { ids } })
