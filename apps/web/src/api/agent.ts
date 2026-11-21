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

/** Un point repéré par la veille de l'agent, avec ce qu'il propose de faire. */
export interface Constat {
  cle: string
  type: string
  categorie: string
  libelle: string
  titre: string
  detail: string
  action: string
  /** `interimaire`, `candidat` ou `mission` : la fiche où agir. */
  cible: string
  id_cible: number
  score: number
  important: boolean
}

export interface Vigilance {
  constats: Constat[]
  par_categorie: Record<string, number>
  categories: Record<string, string>
  importants: number
}

export const lireVigilance = () => requete<Vigilance>('/agent/vigilance')

/** « Utile » ou « pas pertinent » : l'agent en tient compte ; « pas pertinent » masque le point 30 jours. */
export const donnerUnAvis = (cle: string, type: string, avis: 'utile' | 'inutile') =>
  requete<void>('/agent/vigilance/avis', { method: 'POST', body: { cle, type, avis } })
