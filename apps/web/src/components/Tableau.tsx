import type { ReactNode } from 'react'
import type { Presentation } from '../hooks/usePresentation'

/**
 * Tableau d'un écran de liste. En « cartes », c'est le tableau ordinaire (la feuille de style en fait une carte par
 * ligne). En « liste », il reste un tableau serré, une ligne par élément, avec défilement horizontal si l'écran est
 * étroit (classe `defilante` : voir styles/app.css et styles/relief.css).
 */
export function Tableau({ presentation, children }: { presentation: Presentation; children: ReactNode }) {
  if (presentation === 'cartes') return <table>{children}</table>
  return (
    <div className="zone-liste">
      <table className="defilante liste-dense">{children}</table>
    </div>
  )
}
