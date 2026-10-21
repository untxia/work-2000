import { useState } from 'react'

/** Une liste s'affiche en cartes (une par ligne, avec relief) ou en liste (un tableau serré, une ligne par élément). */
export type Presentation = 'cartes' | 'liste'

const cle = (liste: string) => `work2000.presentation.${liste}`

function lire(liste: string): Presentation {
  try {
    return localStorage.getItem(cle(liste)) === 'liste' ? 'liste' : 'cartes'
  } catch {
    return 'cartes'
  }
}

/**
 * Choix « cartes ou liste » d'un écran (`liste` : « missions », « candidats »…), mémorisé dans ce navigateur pour
 * chaque écran. Par défaut : cartes. Voir components/ChoixPresentation.tsx et components/Tableau.tsx.
 */
export function usePresentation(liste: string): [Presentation, (suivante: Presentation) => void] {
  const [presentation, setPresentation] = useState(() => lire(liste))

  function choisir(suivante: Presentation) {
    setPresentation(suivante)
    try {
      localStorage.setItem(cle(liste), suivante)
    } catch {
      // le choix vaut pour cette page seulement
    }
  }

  return [presentation, choisir]
}
