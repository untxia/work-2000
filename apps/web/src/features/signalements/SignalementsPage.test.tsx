import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUCUN_SIGNALEMENT, type Signalements } from '../../api/signalements'
import { SignalementsPage } from './SignalementsPage'

const json = (corps: unknown) => Promise.resolve(new Response(JSON.stringify(corps), { status: 200 }))

const mission = {
  id_affectation: 7, id_mission: 3, id_interimaire: 9, interimaire_nom: 'Ana Diaz', metier: 'Cariste',
  entreprise: 'Logis SA', debut: '2026-11-03T08:00:00', fin: '2026-11-03T16:00:00', motif: 'Malade',
}

describe('SignalementsPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  const afficher = (donnees: Signalements) => {
    vi.mocked(fetch).mockImplementation(() => json(donnees))
    render(
      <MemoryRouter>
        <SignalementsPage />
      </MemoryRouter>,
    )
  }

  it('dit que tout est à jour quand il n\'y a rien', async () => {
    afficher(AUCUN_SIGNALEMENT)
    expect(await screen.findByText(/Rien à traiter/)).toBeTruthy()
  })

  it('liste les trois files avec un lien pour les traiter', async () => {
    afficher({
      pieces_a_verifier: [
        { id_interimaire: 9, interimaire_nom: 'Ana Diaz', id_document: 1, type_document: 'piece_identite', date_reception: '2026-10-20T09:00:00' },
      ],
      empechements: [mission],
      absences_a_traiter: [
        { id_indisponibilite: 4, id_interimaire: 9, interimaire_nom: 'Ana Diaz', debut: '2026-11-03T00:00:00', fin: '2026-11-05T00:00:00', motif: 'Congés', missions: [mission] },
      ],
    })
    expect(await screen.findByText('Pièces à vérifier')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Vérifier ›' }).getAttribute('href')).toBe('/interimaires/9')
    expect(screen.getByText(/Ne peuvent pas venir/)).toBeTruthy()
    expect(screen.getByText(/Absences sur des missions validées/)).toBeTruthy()
    const liens = screen.getAllByRole('link', { name: 'Voir la mission ›' })
    expect(liens.map((l) => l.getAttribute('href'))).toEqual(['/missions/3', '/missions/3'])
  })
})
