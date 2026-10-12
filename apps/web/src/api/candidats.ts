import { requete } from './client'
import type { Candidat, Interdiction } from './types'

export const obtenirCandidat = (id: number) => requete<Candidat>(`/candidats/${id}`)

export const listerInterdictions = (id: number) => requete<Interdiction[]>(`/candidats/${id}/interdictions`)

export interface CandidatResume {
  id_candidat: number
  prenom: string
  nom: string
}

export const listerCandidats = () => requete<CandidatResume[]>('/candidats/', { params: { limit: 100 } })
