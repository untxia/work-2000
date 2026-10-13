import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ParametresPage } from './ParametresPage'

describe('ParametresPage', () => {
  beforeEach(() => {
    localStorage.clear()
    for (const a of ['data-theme', 'data-relief', 'data-taille', 'data-contraste', 'data-mouvement', 'data-espacement', 'data-apercu']) {
      document.documentElement.removeAttribute(a)
    }
  })
  afterEach(cleanup)

  const racine = document.documentElement

  function afficher() {
    render(
      <MemoryRouter>
        <ParametresPage />
      </MemoryRouter>,
    )
  }

  it('change le thème et le mémorise', () => {
    afficher()
    fireEvent.click(screen.getByLabelText('Sombre'))
    expect(racine.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem('work2000.theme')).toBe('sombre')
    fireEvent.click(screen.getByLabelText('Comme mon appareil'))
    expect(racine.hasAttribute('data-theme')).toBe(false)
  })

  it('active et coupe le relief', () => {
    afficher()
    // « Activé » / « Désactivé » existent aussi pour l'aperçu au survol : le relief est le premier groupe
    fireEvent.click(screen.getAllByLabelText('Désactivé')[0])
    expect(racine.hasAttribute('data-relief')).toBe(false)
    fireEvent.click(screen.getAllByLabelText('Activé')[0])
    expect(racine.getAttribute('data-relief')).toBe('on')
  })

  it('coupe l’aperçu au survol', () => {
    afficher()
    fireEvent.click(screen.getAllByLabelText('Désactivé')[1])
    expect(racine.getAttribute('data-apercu')).toBe('non')
  })

  it('applique les préférences d\'accessibilité', () => {
    afficher()
    fireEvent.click(screen.getByLabelText('Très grande'))
    expect(racine.getAttribute('data-taille')).toBe('tres-grande')

    fireEvent.click(screen.getByLabelText(/Renforcé/))
    expect(racine.getAttribute('data-contraste')).toBe('eleve')

    fireEvent.click(screen.getByLabelText('Réduites'))
    expect(racine.getAttribute('data-mouvement')).toBe('reduit')

    fireEvent.click(screen.getByLabelText('Aéré'))
    expect(racine.getAttribute('data-espacement')).toBe('large')
  })

  it('reprend les choix déjà faits', () => {
    localStorage.setItem('work2000.taille', 'grande')
    afficher()
    expect((screen.getByLabelText('Grande') as HTMLInputElement).checked).toBe(true)
  })

  it('indique le produit et le client', () => {
    afficher()
    expect(screen.getByText('Vyra')).toBeTruthy()
  })

  it('propose les fichiers du logo et le lien vers la 3D', () => {
    afficher()
    expect(screen.getByRole('link', { name: /logo en 3D et en réalité virtuelle/ }).getAttribute('href')).toBe('/experience')
    const blanc = screen.getByRole('link', { name: 'Logo, blanc' })
    expect(blanc.getAttribute('href')).toBe('/marque/logo-blanc.svg')
    expect(blanc.hasAttribute('download')).toBe(true)
  })
})
