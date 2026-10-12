import type { StatutEnvoi } from '../api/types'
import { LIBELLES_STATUT } from '../lib/libelles'

const STYLES: Record<StatutEnvoi, { classe: string; icone: string }> = {
  en_attente: { classe: 'neutre', icone: '○' },
  envoye: { classe: 'info', icone: '●' },
  lu: { classe: 'info', icone: '●' },
  accepte: { classe: 'ok', icone: '✔' },
  rejete: { classe: 'ko', icone: '✖' },
}

export function StatutBadge({ statut }: { statut: StatutEnvoi }) {
  const { classe, icone } = STYLES[statut]
  return (
    <span className={`badge ${classe}`}>
      <span aria-hidden="true">{icone}</span>
      {LIBELLES_STATUT[statut]}
    </span>
  )
}
