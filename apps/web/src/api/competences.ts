import { requete } from './client'
import type { Competence } from './types'

export const listerCompetences = () => requete<Competence[]>('/competences/', { params: { limit: 200 } })

export const creerCompetence = (nom: string) =>
  requete<Competence>('/competences/', { method: 'POST', body: { nom } })
