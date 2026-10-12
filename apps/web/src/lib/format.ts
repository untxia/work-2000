/** Mise en forme des valeurs affichées (français). */

const dateHeure = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' })

/** « 86,0 » : une décimale, virgule française. */
export function formatScore(score: number): string {
  return score.toFixed(1).replace('.', ',')
}

export function formatDateHeure(iso: string): string {
  return dateHeure.format(new Date(iso))
}

/** Convertit une saisie de formulaire en nombre entier, ou null si elle est vide. */
export function enEntier(saisie: string): number | null {
  const texte = saisie.trim()
  if (texte === '') return null
  const nombre = Number(texte)
  return Number.isInteger(nombre) ? nombre : null
}

/** Convertit une saisie vide en null (l'API distingue absent et vide). */
export function videEnNull(saisie: string): string | null {
  const texte = saisie.trim()
  return texte === '' ? null : texte
}
