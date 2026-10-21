import type { Calendrier } from '../../api/types'
import { couleurTheme, themeDe } from '../../lib/couleurs'

/**
 * Légende des couleurs : une pastille par **thème** de société présent sur la période (boucherie, électricité,
 * maçonnerie…), puis la signification de l'état. Les personnes se reconnaissent à leur pastille d'initiales colorée.
 */
export function LegendePlanning({ calendrier }: { calendrier: Calendrier }) {
  const themes = new Map<string, string | null>()
  for (const c of calendrier.creneaux) themes.set(themeDe(c.secteur).nom, c.secteur)
  const liste = [...themes].sort((a, b) => a[0].localeCompare(b[0], 'fr'))
  if (liste.length === 0) return null // rien à légender sans créneau
  return (
    <div className="legende-planning" aria-label="Légende des couleurs">
      <span className="legende-titre">Thèmes</span>
      {liste.map(([nom, secteur]) => (
        <span key={nom} className="legende-entreprise">
          <i style={{ background: couleurTheme(secteur) }} aria-hidden="true" />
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
