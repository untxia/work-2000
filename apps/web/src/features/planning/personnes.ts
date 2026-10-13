import type { Calendrier } from '../../api/types'

export interface Personne {
  id: number
  nom: string
}

/** Personnes qui ont au moins un créneau ou une indisponibilité sur la période, par ordre alphabétique. */
export function personnesDuCalendrier(calendrier: Calendrier): Personne[] {
  const parId = new Map<number, string>()
  for (const c of calendrier.creneaux) parId.set(c.id_interimaire, c.interimaire_nom)
  for (const x of calendrier.indisponibilites) parId.set(x.id_interimaire, x.interimaire_nom)
  return [...parId].map(([id, nom]) => ({ id, nom })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}
