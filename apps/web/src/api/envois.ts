import { requete } from './client'
import type { Canal, Envoi, StatutEnvoi } from './types'

export interface NouvelEnvoi {
  id_candidat: number
  id_entreprise: number
  id_perimetre: number
  canal: Canal
}

export const listerEnvois = (statut?: StatutEnvoi) =>
  requete<Envoi[]>('/envois-profil/', { params: { statut, limit: 100 } })

export const creerEnvoi = (envoi: NouvelEnvoi) => requete<Envoi>('/envois-profil/', { method: 'POST', body: envoi })

export const changerStatut = (id: number, statut: StatutEnvoi) =>
  requete<Envoi>(`/envois-profil/${id}`, { method: 'PATCH', body: { statut } })
