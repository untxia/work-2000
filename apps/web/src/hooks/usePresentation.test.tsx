import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EntreprisesPage } from '../features/entreprises/EntreprisesPage'
import { MissionsPage } from '../features/missions/MissionsPage'
import { usePresentation } from './usePresentation'

const json = (corps: unknown) => Promise.resolve(new Response(JSON.stringify(corps), { status: 200 }))

function Essai({ liste }: { liste: string }) {
  const [presentation, choisir] = usePresentation(liste)
  return (
    <button type="button" onClick={() => choisir(presentation === 'liste' ? 'cartes' : 'liste')}>
      {presentation}
    </button>
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn())
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('usePresentation', () => {
  it('commence en liste, mémorise le choix pour chaque écran séparément', () => {
    const { unmount } = render(<Essai liste="missions" />)
    expect(screen.getByRole('button').textContent).toBe('liste')
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('button').textContent).toBe('cartes')
    unmount()

    render(<Essai liste="missions" />)
    expect(screen.getByRole('button').textContent).toBe('cartes') // retrouvé
    cleanup()
    render(<Essai liste="candidats" />)
    expect(screen.getByRole('button').textContent).toBe('liste') // un autre écran garde son propre choix
  })

  it('résiste à un stockage illisible', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqué')
    })
    render(<Essai liste="missions" />)
    expect(screen.getByRole('button').textContent).toBe('liste')
    vi.restoreAllMocks()
  })
})

describe('choix cartes ou liste sur les écrans de liste', () => {
  it('affiche les missions en liste serrée, puis passe aux cartes', async () => {
    vi.mocked(fetch).mockReturnValue(
      json([
        {
          id_mission: 1, id_entreprise: 1, entreprise_nom: 'Boucherie Lafont', entreprise_secteur: null, metier: 'Boucher',
          localisation: 'Pau', date_debut: '2026-11-02T08:00:00', date_fin: '2026-11-06T17:00:00', nombre_postes: 1, statut: 'ajoutee',
        },
      ]),
    )
    render(
      <MemoryRouter>
        <MissionsPage />
      </MemoryRouter>,
    )
    await screen.findByRole('link', { name: 'Boucher' })
    expect(document.querySelector('.zone-liste table.defilante.liste-dense')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Liste/ }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: /Cartes/ }))
    expect(document.querySelector('table.liste-dense')).toBeNull()
    expect(screen.getByRole('button', { name: /Cartes/ }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: /Liste/ }))
    expect(document.querySelector('table.liste-dense')).toBeTruthy()
  })

  it('retrouve le choix « Cartes » à la réouverture des entreprises', async () => {
    localStorage.setItem('work2000.presentation.entreprises', 'cartes')
    vi.mocked(fetch).mockReturnValue(
      json([{ id_entreprise: 1, nom: 'Garage Moulin', secteur: 'Automobile', localisation: 'Pau', email_contact: 'a@b.fr', accepte_profils: true, motif_refus: null, canal_prefere: null, adresse: null }]),
    )
    render(
      <MemoryRouter>
        <EntreprisesPage />
      </MemoryRouter>,
    )
    await screen.findByText('Garage Moulin')
    expect(document.querySelector('table.liste-dense')).toBeNull()
  })
})
