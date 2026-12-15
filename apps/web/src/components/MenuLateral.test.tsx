import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMenuReduit } from '../hooks/useMenuReduit'
import type { EntreeMenu } from '../lib/navigation'
import { MenuLateral } from './MenuLateral'

const entrees: EntreeMenu[] = [
  { vers: '/planning', libelle: 'Planning', raccourci: 'p' },
  { vers: '/a-valider', libelle: 'À valider', raccourci: 'v', compteur: 'propositions' },
]
const nombres = { propositions: 41, messages: 0, echeances: 0, signalements: 0, veille: 0, demandes: 0 }

function afficher(reduit: boolean, onBascule = vi.fn()) {
  render(
    <MemoryRouter>
      <MenuLateral entrees={entrees} nombres={nombres} reduit={reduit} onBascule={onBascule} />
    </MemoryRouter>,
  )
  return onBascule
}

function Essai() {
  const [reduit, basculer] = useMenuReduit()
  return (
    <button type="button" onClick={basculer}>
      {reduit ? 'rangé' : 'déployé'}
    </button>
  )
}

describe('MenuLateral', () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)

  it('liste les écrans avec leur nom, leur compteur et une info-bulle', () => {
    afficher(false)
    const lien = screen.getByRole('link', { name: /À valider/ })
    expect(lien.getAttribute('href')).toBe('/a-valider')
    expect(lien.getAttribute('title')).toBe('À valider') // lisible aussi quand le menu est rangé
    expect(screen.getByLabelText('41 en attente')).toBeTruthy()
  })

  it('propose de ranger le menu, puis de le déployer', () => {
    const onBascule = afficher(false)
    const bouton = screen.getByRole('button', { name: 'Ranger le menu' })
    expect(bouton.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(bouton)
    expect(onBascule).toHaveBeenCalledTimes(1)

    cleanup()
    afficher(true)
    expect(screen.getByRole('button', { name: 'Déployer le menu' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('garde les noms pour les lecteurs d’écran quand le menu est rangé', () => {
    afficher(true)
    expect(screen.getByRole('link', { name: /Planning/ })).toBeTruthy()
  })
})

describe('useMenuReduit', () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)

  it('commence déployé, et retient le choix pour la fois suivante', () => {
    const { unmount } = render(<Essai />)
    expect(screen.getByRole('button').textContent).toBe('déployé')
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('button').textContent).toBe('rangé')
    unmount()

    render(<Essai />)
    expect(screen.getByRole('button').textContent).toBe('rangé')
  })

  it('résiste à un stockage illisible', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqué')
    })
    render(<Essai />)
    expect(screen.getByRole('button').textContent).toBe('déployé')
    vi.restoreAllMocks()
  })
})
