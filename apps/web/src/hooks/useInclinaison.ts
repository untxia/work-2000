import { useEffect } from 'react'
import { mouvementReduit } from '../session/accessibilite'

/** Inclinaison maximale d'une carte, en degrés. */
const ANGLE_MAX_X = 4
const ANGLE_MAX_Y = 6

/** Éléments qui réagissent au pointeur (voir styles/relief.css). */
const CIBLES = '.card, .candidat, .creneau, table:not(.defilante):not(.planning) tbody tr'

export interface Inclinaison {
  /** Rotation autour de l'axe horizontal (la carte se penche vers le haut ou le bas), en degrés. */
  rx: number
  /** Rotation autour de l'axe vertical, en degrés. */
  ry: number
  /** Position du reflet, en pourcentage de la carte. */
  mx: number
  my: number
}

/**
 * Inclinaison d'une carte dont le pointeur est en (x, y) ; (0, 0) = bord haut gauche de `rect`.
 * Une carte très grande (plus de 500 px de haut) ne s'incline presque pas : l'effet serait gênant.
 */
export function calculerInclinaison(rect: { width: number; height: number }, x: number, y: number): Inclinaison {
  const px = Math.min(1, Math.max(0, x / (rect.width || 1)))
  const py = Math.min(1, Math.max(0, y / (rect.height || 1)))
  const reduction = rect.height > 500 ? 0.25 : 1
  return {
    rx: (0.5 - py) * 2 * ANGLE_MAX_X * reduction,
    ry: (px - 0.5) * 2 * ANGLE_MAX_Y * reduction,
    mx: px * 100,
    my: py * 100,
  }
}

function poser(el: HTMLElement, i: Inclinaison | null): void {
  if (i === null) {
    for (const nom of ['--rx', '--ry', '--mx', '--my']) el.style.removeProperty(nom)
    return
  }
  el.style.setProperty('--rx', `${i.rx.toFixed(2)}deg`)
  el.style.setProperty('--ry', `${i.ry.toFixed(2)}deg`)
  el.style.setProperty('--mx', `${i.mx.toFixed(0)}%`)
  el.style.setProperty('--my', `${i.my.toFixed(0)}%`)
}

/**
 * Fait suivre le pointeur par les cartes de `racine` (inclinaison et reflet). Un seul écouteur sur la
 * zone. Sans effet sur écran tactile, quand l'utilisateur demande moins d'animations, ou si le relief
 * est coupé.
 */
export function useInclinaison(racine: () => HTMLElement | null): void {
  useEffect(() => {
    const zone = racine()
    const aSouris = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false
    if (!zone || !aSouris || mouvementReduit()) return

    let courant: HTMLElement | null = null
    let image = 0

    const relacher = () => {
      if (courant) poser(courant, null)
      courant = null
    }
    const suivre = (e: PointerEvent) => {
      if (document.documentElement.getAttribute('data-relief') !== 'on') return
      cancelAnimationFrame(image)
      image = requestAnimationFrame(() => {
        const cible = (e.target as Element | null)?.closest<HTMLElement>(CIBLES) ?? null
        if (cible !== courant) relacher()
        if (!cible) return
        const rect = cible.getBoundingClientRect()
        courant = cible
        poser(cible, calculerInclinaison(rect, e.clientX - rect.left, e.clientY - rect.top))
      })
    }

    zone.addEventListener('pointermove', suivre)
    zone.addEventListener('pointerleave', relacher)
    return () => {
      cancelAnimationFrame(image)
      zone.removeEventListener('pointermove', suivre)
      zone.removeEventListener('pointerleave', relacher)
      relacher()
    }
    // `racine` est recréé à chaque rendu : la zone observée ne change pas pendant la vie du cadre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
