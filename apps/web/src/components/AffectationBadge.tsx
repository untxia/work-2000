import type { StatutAffectation } from '../api/types'
import { LIBELLES_STATUT_AFFECTATION } from '../lib/libelles'

const STYLES: Record<StatutAffectation, { classe: string; icone: string }> = {
  propose: { classe: 'warn', icone: '○' },
  valide: { classe: 'ok', icone: '✔' },
  annule: { classe: 'neutre', icone: '✖' },
}

/** Statut d'un créneau de planning : proposé (à valider), validé ou annulé. */
export function AffectationBadge({ statut }: { statut: StatutAffectation }) {
  const { classe, icone } = STYLES[statut]
  return (
    <span className={`badge ${classe}`}>
      <span aria-hidden="true">{icone}</span>
      {LIBELLES_STATUT_AFFECTATION[statut]}
    </span>
  )
}
