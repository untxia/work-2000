import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { choisirSaison } from '../session/saison'
import { DecorSaison } from './DecorSaison'

describe('DecorSaison', () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)

  it('affiche le décor de la saison choisie, caché aux lecteurs d\'écran', () => {
    choisirSaison('octobre')
    const { container } = render(<DecorSaison />)
    const decor = container.querySelector('.decor-saison')!
    expect(decor.getAttribute('aria-hidden')).toBe('true')
    expect(decor.getAttribute('data-saison')).toBe('octobre')
    expect(container.querySelector('.saison-message')?.textContent).toBe('Octobre rose')
    expect(container.querySelectorAll('.particule').length).toBeGreaterThan(8)
  })

  it('suit le choix des Paramètres sans recharger, et disparaît sur « Aucun »', () => {
    const { container } = render(<DecorSaison />)
    act(() => choisirSaison('decembre'))
    expect(container.querySelector('.decor-saison')?.getAttribute('data-saison')).toBe('decembre')
    act(() => choisirSaison('aucun'))
    expect(container.querySelector('.decor-saison')).toBeNull()
  })

  it('suit la date par défaut', () => {
    const { container } = render(<DecorSaison />)
    expect(container.querySelector('.decor-saison')?.getAttribute('data-saison')).toBeTruthy()
  })
})
