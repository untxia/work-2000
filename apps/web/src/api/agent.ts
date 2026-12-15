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
  urgence: 'urgent' | 'important' | 'a_prevoir'
  /** Faux pour une obligation légale (DPAE, contrats, suppression RGPD) : elle ne peut pas être masquée. */
  masquable: boolean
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

export interface Recapitulatif {
  points: number
  destinataires: string[]
  envoye: boolean
  /** Pourquoi rien n'est parti (rien d'urgent, pas de fournisseur de mail…). */
  raison: string | null
}

/** Envoie tout de suite aux administrateurs, par mail, les points urgents de la veille. */
export const envoyerLeRecapitulatif = () => requete<Recapitulatif>('/agent/vigilance/recapitulatif', { method: 'POST' })

export interface Rappels {
  prepares: number
  ids_messages: number[]
  /** Nombre de personnes ou d'entreprises non relancées, par raison (consentement, coordonnées, déjà relancé…). */
  ignores: Record<string, number>
}

/** L'agent prépare les rappels (contrats à signer, heures à saisir ou à valider) : rien ne part avant ta validation. */
export const preparerLesRappels = () => requete<Rappels>('/agent/rappels', { method: 'POST' })
