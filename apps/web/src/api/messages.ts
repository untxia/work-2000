import { requete } from './client'
import type { Canal } from './types'

export type StatutMessage = 'a_valider' | 'envoye' | 'echec' | 'refuse'
export type TypeDestinataire = 'candidat' | 'interimaire' | 'entreprise'

export interface Message {
  id_message: number
  id_envoi: number | null
  /** Envoi groupé : les messages d'un même lot partagent leur texte. */
  id_lot: number | null
  /** Texte partagé du lot, avec `{prenom}` et `{nom}` à remplir pour chaque destinataire. */
  lot_contenu: string | null
  lot_objet: string | null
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
  /** Réponse marquée à la main : aucun canal entrant n'est branché. */
  reponse_le: string | null
}

export interface Modele {
  id: string
  libelle: string
  /** Variables à saisir ; le nom et le prénom du destinataire sont remplis automatiquement. */
  variables: string[]
}

export interface ConfigurationMessagerie {
  fournisseur: 'aucun' | 'journal' | 'smtp' | 'brevo'
  canaux: Canal[]
}

export interface NouveauMessage {
  destinataires: { type: TypeDestinataire; id: number }[]
  modele?: string
  variables?: Record<string, string>
  contenu?: string
  objet?: string
  canal?: Canal
  /** Mission annoncée : ses informations remplissent le modèle. */
  id_mission?: number
  /** Envoyer tout de suite au lieu de laisser les messages à valider. */
  valider?: boolean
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

/** Aperçu du premier message d'un envoi, sans rien créer. */
export interface Apercu {
  nombre: number
  destinataire_nom: string
  canal: Canal
  objet: string | null
  contenu: string
  /** Personnes qui ne recevront rien (par exemple faute de consentement). */
  non_contactables: string[]
}

/** Personne que l'agent suggère pour une annonce, avec les raisons de son classement. */
export interface Suggestion {
  type: TypeDestinataire
  id: number
  nom: string
  raisons: string[]
  contactable: boolean
}

export const apercuMessage = (message: NouveauMessage) =>
  requete<Apercu>('/messages/apercu', { method: 'POST', body: message })

export const suggestionsPourMission = (idMission: number, nombre = 20) =>
  requete<Suggestion[]>('/messages/suggestions', { params: { id_mission: idMission, nombre } })

/** Retouche le texte partagé d'un envoi groupé : tous les messages pas encore partis sont réécrits. */
export const modifierLot = (idLot: number, modification: { contenu?: string; objet?: string; canal?: Canal }) =>
  requete<Message[]>(`/messages/lots/${idLot}`, { method: 'PATCH', body: modification })

export const refuserLot = (ids: number[]) =>
  requete<Message[]>('/messages/refuser-lot', { method: 'POST', body: { ids } })

/** Marque (ou retire, avec `recue: false`) la réponse du destinataire à un message envoyé. */
export const marquerReponse = (id: number, recue = true) =>
  requete<Message>(`/messages/${id}/reponse`, { method: 'POST', params: { recue } })
