import { requete } from './client'
import type { Entreprise } from './types'

export const listerEntreprises = () =>
  requete<Entreprise[]>('/entreprises-utilisatrices/', { params: { limit: 100 } })
