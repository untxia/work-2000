import type { Calendrier } from '../api/types'
import { enCsv } from './csv'
import { LIBELLES_STATUT_AFFECTATION } from './libelles'

const date = (iso: string) => iso.replace('T', ' ').slice(0, 16)

/**
 * Le planning affiché en CSV : une ligne par créneau puis par indisponibilité ; on filtre par société ou par
 * personne directement dans le tableur. Aucune donnée sensible : ni RIB, ni numéro de sécurité sociale, ni
 * coordonnées.
 */
export function planningEnCsv(calendrier: Calendrier): string {
  return enCsv([
    ['Début', 'Fin', 'Personne', 'Type', 'Métier', 'Entreprise', 'Lieu', 'Statut'],
    ...calendrier.creneaux.map((c) => [
      date(c.debut),
      date(c.fin),
      c.interimaire_nom,
      'Mission',
      c.metier,
      c.entreprise,
      c.localisation,
      LIBELLES_STATUT_AFFECTATION[c.statut],
    ]),
    ...calendrier.indisponibilites.map((x) => [
      date(x.debut),
      date(x.fin),
      x.interimaire_nom,
      'Indisponibilité',
      x.motif ?? '',
      '',
      '',
      '',
    ]),
  ])
}
