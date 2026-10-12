import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PerimetresPage } from './PerimetresPage'

function repondre(corps: unknown, statut = 200) {
  return Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))
}

function afficher() {
  render(
    <MemoryRouter>
      <PerimetresPage />
    </MemoryRouter>,
  )
}

describe('PerimetresPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('affiche les périmètres renvoyés par l\'API', async () => {
    vi.mocked(fetch).mockReturnValue(
      repondre([
        {
          id_perimetre: 1, metier: 'Boucher', code_rome: 'D1104', localisation: 'Pau', rayon_km: 30,
          experience_min: 2, experience_max: null, description: null,
          competences: [{ id_competence: 1, obligatoire: true }, { id_competence: 2, obligatoire: false }],
        },
      ]),
    )
    afficher()
    expect(await screen.findByRole('link', { name: 'Boucher' })).toBeTruthy()
    expect(screen.getByText('Pau')).toBeTruthy()
    expect(screen.getByText('2 (1 oblig.)')).toBeTruthy()
  })

  it('propose de créer un périmètre quand la liste est vide', async () => {
    vi.mocked(fetch).mockReturnValue(repondre([]))
    afficher()
    expect(await screen.findByText(/Aucun périmètre/)).toBeTruthy()
  })

  it('affiche le message de l\'API en cas d\'erreur', async () => {
    vi.mocked(fetch).mockReturnValue(repondre({ detail: 'Erreur de test' }, 500))
    afficher()
    expect(await screen.findByText('Erreur de test')).toBeTruthy()
  })
})
