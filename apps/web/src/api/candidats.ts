import { requete } from './client'
import type { Candidat, Interdiction } from './types'

export const obtenirCandidat = (id: number) => requete<Candidat>(`/candidats/${id}`)

export const listerInterdictions = (id: number) => requete<Interdiction[]>(`/candidats/${id}/interdictions`)
