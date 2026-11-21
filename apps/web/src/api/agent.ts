import { requete } from './client'

export interface CritereAppris {
  code: string
  libelle: string
  depart: number
  poids: number
  /** Décisions où ce critère était présent. */
  observations: number
}

/** Ce que l'agent a appris seul des décisions humaines (aucun modèle externe, aucun jeton). */
export interface Apprentissage {
  criteres: CritereAppris[]
  decisions: Record<string, number>
  total: number
  derniere: string | null
}

export const lireApprentissage = () => requete<Apprentissage>('/agent/apprentissage')

export const rejouerHistorique = () => requete<Apprentissage>('/agent/apprentissage/rejouer', { method: 'POST' })

export const reinitialiserApprentissage = () =>
  requete<Apprentissage>('/agent/apprentissage/reinitialiser', { method: 'POST' })
