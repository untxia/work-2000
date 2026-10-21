import { useEffect, type RefObject } from 'react'

/**
 * Publie la hauteur de l'en-tête dans `--hauteur-entete` : quand l'en-tête reste en haut de l'écran (mode relief),
 * le menu de gauche se cale juste dessous au lieu de passer derrière. Suit les changements de taille (fenêtre,
 * taille de texte choisie dans les Paramètres).
 */
export function useHauteurEntete(entete: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = entete.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const publier = () => document.documentElement.style.setProperty('--hauteur-entete', `${element.offsetHeight}px`)
    publier()
    const observateur = new ResizeObserver(publier)
    observateur.observe(element)
    return () => observateur.disconnect()
  }, [entete])
}
