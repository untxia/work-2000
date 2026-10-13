import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CLE_LANCEMENT, EcranLancement, rejouerLancement } from './EcranLancement'

describe('EcranLancement', () => {
  beforeEach(() => {
    sessionStorage.clear()
    document.documentElement.removeAttribute('data-mouvement')
    vi.useFakeTimers()
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('joue une fois, puis se retire tout seul', async () => {
    const { container } = render(<EcranLancement />)
    expect(container.querySelector('.lancement')).not.toBeNull()
    expect(sessionStorage.getItem(CLE_LANCEMENT)).toBe('1')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2600)
    })
    expect(container.querySelector('.lancement.sortie')).not.toBeNull()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600)
    })
    expect(container.querySelector('.lancement')).toBeNull()
  })

  it('ne se rejoue pas dans la même session', () => {
    sessionStorage.setItem(CLE_LANCEMENT, '1')
    const { container } = render(<EcranLancement />)
    expect(container.querySelector('.lancement')).toBeNull()
  })

  it('est ignoré quand les animations sont réduites', () => {
    document.documentElement.setAttribute('data-mouvement', 'reduit')
    const { container } = render(<EcranLancement />)
    expect(container.querySelector('.lancement')).toBeNull()
  })

  it('se passe d\'un clic', async () => {
    const { container } = render(<EcranLancement />)
    fireEvent.click(container.querySelector('.lancement')!)
    expect(container.querySelector('.lancement.sortie')).not.toBeNull()
  })

  it('se rejoue après « Revoir l\'animation »', () => {
    sessionStorage.setItem(CLE_LANCEMENT, '1')
    rejouerLancement()
    const { container } = render(<EcranLancement />)
    expect(container.querySelector('.lancement')).not.toBeNull()
  })

  it('porte le nom du produit', () => {
    render(<EcranLancement />)
    expect(screen.getAllByRole('img', { name: 'Vyra' }).length).toBeGreaterThan(0)
  })
})
