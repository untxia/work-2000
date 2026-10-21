import type { ReactNode } from 'react'
import type { Presentation } from '../hooks/usePresentation'

/**
 * Tableau d'un écran de liste. En « cartes », c'est le tableau ordinaire (la feuille de style en fait une carte par
 * ligne). En « liste », il reste un tableau serré, une ligne par élément, avec défilement horizontal si l'écran est
 * étroit (classe `defilante` : voir styles/app.css et styles/relief.css).
 *
 * `uneLigne` : chaque élément tient sur **une seule ligne** (rien ne passe à la ligne, interlignes réduits, texte
 * long coupé par « … ») ; le détail se montre ailleurs, par exemple dans une petite carte au clic.
 */
export function Tableau({
  presentation,
  uneLigne = false,
  children,
}: {
  presentation: Presentation
  uneLigne?: boolean
  children: ReactNode
}) {
  if (presentation === 'cartes') return <table>{children}</table>
  return (
    <div className="zone-liste">
      <table className={`defilante liste-dense${uneLigne ? ' une-ligne' : ''}`}>{children}</table>
    </div>
  )
}
