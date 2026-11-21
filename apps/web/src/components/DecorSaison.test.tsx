import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LIBELLES_SAISON, type CleSaison } from '../lib/saisons'
import { choisirSaison } from '../session/saison'
import { DecorSaison } from './DecorSaison'

describe('DecorSaison', () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)

  it('Movember : la banderole passe et les passants portent la moustache', () => {
    choisirSaison('novembre')
    const { container } = render(<DecorSaison />)
    const decor = container.querySelector('.decor-saison')!
    expect(decor.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('.texte-banderole')?.textContent).toBe('Movember : agissons pour la santé des hommes')
    expect(container.querySelectorAll('.passant').length).toBe(3)
    expect(container.querySelectorAll('.passant .moustache').length).toBe(3)
  })

  it('Noël : le traîneau tire la banderole, la neige tombe', () => {
    choisirSaison('decembre')
    const { container } = render(<DecorSaison />)
    expect(container.querySelector('.renne')).not.toBeNull()
    expect(container.querySelector('.particule.neige')).not.toBeNull()
    expect(container.querySelector('.texte-banderole')?.textContent).toContain('Joyeux Noël')
  })

  it('a une scène avec banderole pour chaque mois et pour Pâques', () => {
    for (const cle of Object.keys(LIBELLES_SAISON) as CleSaison[]) {
      choisirSaison(cle)
      const { container, unmount } = render(<DecorSaison />)
      expect(container.querySelector('.texte-banderole')?.textContent, cle).toBeTruthy()
      expect(container.querySelector('.passant'), cle).not.toBeNull()
      unmount()
    }
  })

  it('suit le choix des Paramètres sans recharger, et disparaît sur « Aucun »', () => {
    const { container } = render(<DecorSaison />)
    act(() => choisirSaison('octobre'))
    expect(container.querySelector('.decor-saison')?.getAttribute('data-saison')).toBe('octobre')
    act(() => choisirSaison('aucun'))
    expect(container.querySelector('.decor-saison')).toBeNull()
  })
})
