import { requete } from './client'
import type { StatutAcompte } from './moi'

export interface AcompteAgence {
  id_demande: number
  id_interimaire: number
  interimaire_nom: string
  montant_euros: number
  statut: StatutAcompte
  demande_le: string
  traite_le: string | null
  traite_par: string | null
  motif_refus: string | null
}

export interface MessageRecu {
  id_message: number
  id_interimaire: number
  interimaire_nom: string
  contenu: string
  envoye_le: string
  traite_le: string | null
  traite_par: string | null
}

export const listerAcomptes = (statut?: StatutAcompte) => requete<AcompteAgence[]>('/acomptes', { params: { statut } })

export const accorderAcompte = (id: number) => requete<AcompteAgence>(`/acomptes/${id}/accorder`, { method: 'POST' })

export const refuserAcompte = (id: number, motif: string) =>
  requete<AcompteAgence>(`/acomptes/${id}/refuser`, { method: 'POST', body: { motif } })

export const listerMessagesRecus = (traites = false) =>
  requete<MessageRecu[]>('/messages-recus', { params: { traites } })

export const traiterMessageRecu = (id: number) => requete<MessageRecu>(`/messages-recus/${id}/traiter`, { method: 'POST' })
