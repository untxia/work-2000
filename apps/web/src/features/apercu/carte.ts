import { adresseFiche, type TypeCarte } from './chargeurs'

/**
 * Attributs à poser sur la ligne (`<tr>`) d'une liste pour qu'elle réagisse au survol (aperçu agrandi) et au
 * clic (ouverture de la fiche). Lus par components/ApercuSurvol.tsx.
 */
export function attributsCarte(type: TypeCarte, id: number) {
  return { 'data-apercu': `${type}:${id}`, 'data-vers': adresseFiche(type, id) } as const
}

/** Décode `data-apercu` ; undefined si la valeur n'est pas celle d'une carte connue. */
export function lireCarte(valeur: string | null | undefined): { type: TypeCarte; id: number } | undefined {
  const [type, id] = (valeur ?? '').split(':')
  const numero = Number(id)
  if (!['interimaire', 'candidat', 'entreprise'].includes(type) || !Number.isInteger(numero)) return undefined
  return { type: type as TypeCarte, id: numero }
}
