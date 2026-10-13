import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { Lien } from './Lien'

function afficher() {
  render(
    <MemoryRouter>
      <Lien to="/missions/12">Boucher</Lien>
      <Lien to="/missions">Retour</Lien>
    </MemoryRouter>,
  )
}

describe('Lien', () => {
  afterEach(() => {
    cleanup()
    window.history.pushState({}, '', '/')
  })

  it('nomme la carte ouverte quand on va depuis une liste vers une fiche', () => {
    window.history.pushState({}, '', '/missions')
    afficher()
    const lien = screen.getByRole('link', { name: 'Boucher' })
    fireEvent.click(lien)
    expect(lien.style.getPropertyValue('view-transition-name')).toBe('carte-ouverte')
  })

  it('ne nomme pas un lien vers une liste', () => {
    afficher()
    const lien = screen.getByRole('link', { name: 'Retour' })
    fireEvent.click(lien)
    expect(lien.style.getPropertyValue('view-transition-name')).toBe('')
  })

  it('ne nomme pas un lien depuis une autre fiche (le titre porte déjà le nom)', () => {
    window.history.pushState({}, '', '/missions/3')
    afficher()
    const lien = screen.getByRole('link', { name: 'Boucher' })
    fireEvent.click(lien)
    expect(lien.style.getPropertyValue('view-transition-name')).toBe('')
  })
})
