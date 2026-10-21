import type { Presentation } from '../hooks/usePresentation'

interface Props {
  valeur: Presentation
  onChange: (presentation: Presentation) => void
}

/** Bascule « Cartes / Liste » d'un écran de liste. L'état se lit par `aria-pressed` et par le libellé. */
export function ChoixPresentation({ valeur, onChange }: Props) {
  return (
    <div className="bascule" role="group" aria-label="Présentation de la liste">
      <button type="button" className="btn secondaire" aria-pressed={valeur === 'cartes'} onClick={() => onChange('cartes')}>
        <span aria-hidden="true">▦ </span>Cartes
      </button>
      <button type="button" className="btn secondaire" aria-pressed={valeur === 'liste'} onClick={() => onChange('liste')}>
        <span aria-hidden="true">☰ </span>Liste
      </button>
    </div>
  )
}
