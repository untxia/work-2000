import { useEffect, useRef } from 'react'

/** Délai pour taper la lettre après « g ». */
const DELAI_SEQUENCE_MS = 1200

function dansUnChamp(cible: EventTarget | null): boolean {
  if (!(cible instanceof HTMLElement)) return false
  return cible.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(cible.tagName)
}

interface Raccourcis {
  /** Ctrl+K (ou Cmd+K) ou « / » : ouvrir la recherche. */
  ouvrirRecherche: () => void
  /** « g » puis une lettre : aller à un écran. Reçoit la lettre ; renvoie vrai si elle est connue. */
  allerA: (lettre: string) => boolean
}

/**
 * Raccourcis clavier globaux. Ils sont ignorés quand on tape dans un champ, pour ne jamais gêner la saisie.
 * Les lettres des écrans sont déclarées dans lib/navigation.ts.
 */
export function useRaccourcis({ ouvrirRecherche, allerA }: Raccourcis) {
  const sequence = useRef<ReturnType<typeof setTimeout>>(undefined)
  const attendLettre = useRef(false)

  useEffect(() => {
    function surTouche(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ouvrirRecherche()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey || dansUnChamp(e.target)) return
      if (attendLettre.current) {
        attendLettre.current = false
        clearTimeout(sequence.current)
        if (allerA(e.key.toLowerCase())) e.preventDefault()
        return
      }
      if (e.key === '/') {
        e.preventDefault()
        ouvrirRecherche()
      } else if (e.key === 'g') {
        attendLettre.current = true
        sequence.current = setTimeout(() => (attendLettre.current = false), DELAI_SEQUENCE_MS)
      }
    }
    window.addEventListener('keydown', surTouche)
    return () => {
      window.removeEventListener('keydown', surTouche)
      clearTimeout(sequence.current)
    }
  }, [ouvrirRecherche, allerA])
}
