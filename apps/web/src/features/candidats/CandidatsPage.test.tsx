import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

  it('envoie la recherche saisie à l’API, sans rechercher à chaque touche', async () => {
    vi.mocked(fetch).mockImplementation(() => json([candidat()]))
    afficher()
    await screen.findByRole('link', { name: 'Jean Dupont' })

    fireEvent.change(screen.getByLabelText('Rechercher'), { target: { value: 'dup' } })
    await vi.waitFor(() => {
      const urls = vi.mocked(fetch).mock.calls.map(([u]) => String(u))
      expect(urls.some((u) => u.includes('recherche=dup'))).toBe(true)
    })
    const urls = vi.mocked(fetch).mock.calls.map(([u]) => String(u))
    expect(urls.filter((u) => u.includes('recherche=')).length).toBe(1)
  })

  it('dit quand la recherche ne trouve personne', async () => {
    vi.mocked(fetch).mockImplementation((url) =>
      json(String(url).includes('recherche=zzz') ? [] : [candidat()]),
    )
    afficher()
    await screen.findByRole('link', { name: 'Jean Dupont' })
    fireEvent.change(screen.getByLabelText('Rechercher'), { target: { value: 'zzz' } })
    expect(await screen.findByText('Aucun candidat ne correspond à cette recherche.')).toBeTruthy()
  })

  it('charge la suite avec « Charger plus »', async () => {
    const page = (debut: number, n: number) =>
      Array.from({ length: n }, (_, i) => candidat({ id_candidat: debut + i, prenom: `Prénom${debut + i}`, nom: 'X', email: `${debut + i}@x.fr` }))
    vi.mocked(fetch).mockImplementation((url) =>
      json(String(url).includes('skip=20') ? page(21, 2) : page(1, 20)),
    )
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Charger plus' }))
    expect(await screen.findByRole('link', { name: 'Prénom22 X' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Charger plus' })).toBeNull()
    expect(screen.getByText('22 affiché(s)')).toBeTruthy()
  })
})
