import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Candidat } from '../../api/types'
import { CandidatsPage } from './CandidatsPage'

const candidat = (surcharge: Partial<Candidat> = {}): Candidat => ({
  id_candidat: 1, prenom: 'Jean', nom: 'Dupont', email: 'jean@exemple.fr', telephone: null, localisation: 'Pau',
  statut_disponibilite: 'immédiat', experience_annees: 5, metier: 'Boucher', titre_poste: null, code_rome: 'D1104',
  consentement_envoi: true, canal_prefere: 'sms', competences: [], ...surcharge,
})

const json = (corps: unknown) => Promise.resolve(new Response(JSON.stringify(corps), { status: 200 }))

function afficher() {
  render(
    <MemoryRouter>
      <CandidatsPage />
    </MemoryRouter>,
  )
}

describe('CandidatsPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('liste les candidats avec leur consentement', async () => {
    vi.mocked(fetch).mockReturnValue(
      json([
        candidat(),
        candidat({ id_candidat: 2, prenom: 'Paul', nom: 'Girard', consentement_envoi: false, canal_prefere: null }),
      ]),
    )
    afficher()
    expect(await screen.findByRole('link', { name: 'Jean Dupont' })).toBeTruthy()
    expect(screen.getByText('✔ Donné')).toBeTruthy()
    expect(screen.getByText('✖ Absent')).toBeTruthy()
    expect(screen.getByText('SMS')).toBeTruthy()
  })

  it('invite à créer un premier candidat', async () => {
    vi.mocked(fetch).mockReturnValue(json([]))
    afficher()
    expect(await screen.findByText(/Aucun candidat/)).toBeTruthy()
  })
})
