/** Niveaux de score de la charte graphique : ≥ 80 élevé, 60 à 79 moyen, < 60 sous le seuil d'envoi. */

export type NiveauScore = 'eleve' | 'moyen' | 'faible'

export interface AffichageScore {
  niveau: NiveauScore
  /** Icône et libellé accompagnent toujours la couleur (accessibilité). */
  icone: string
  libelle: string
}

export function niveauScore(score: number): AffichageScore {
  if (score >= 80) return { niveau: 'eleve', icone: '✔', libelle: 'Excellent' }
  if (score >= 60) return { niveau: 'moyen', icone: '⚠', libelle: 'Correct' }
  return { niveau: 'faible', icone: '✖', libelle: 'Insuffisant' }
}
