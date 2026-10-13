import type { Calendrier } from '../../api/types'
import { couleurEntreprise } from '../../lib/couleurs'

/**
 * Légende des couleurs : une pastille par entreprise présente sur la période, puis la signification de l'état.
 * Les personnes se reconnaissent à leur pastille d'initiales colorée.
 */
export function LegendePlanning({ calendrier }: { calendrier: Calendrier }) {
  const entreprises = new Map<number, string>()
  for (const c of calendrier.creneaux) entreprises.set(c.id_entreprise, c.entreprise)
  const liste = [...entreprises].sort((a, b) => a[1].localeCompare(b[1], 'fr'))
  if (liste.length === 0) return null // rien à légender sans créneau
  return (
    <div className="legende-planning" aria-label="Légende des couleurs">
      <span className="legende-titre">Entreprises</span>
      {liste.map(([id, nom]) => (
        <span key={id} className="legende-entreprise">
          <i style={{ background: couleurEntreprise(id) }} aria-hidden="true" />
          {nom}
        </span>
      ))}
      <span className="legende-etats">
        <span aria-hidden="true">✔</span> validé (trait plein) · <span aria-hidden="true">○</span> proposé (pointillé) ·{' '}
        <span aria-hidden="true">⛔</span> indisponible (hachuré)
      </span>
    </div>
  )
}
