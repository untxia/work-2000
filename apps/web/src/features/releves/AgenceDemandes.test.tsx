import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DemandesPage } from '../demandes/DemandesPage'
import { CarteAccesPortail } from '../entreprises/CarteAccesPortail'
import { RelevesPage } from './RelevesPage'

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(statut === 204 ? null : JSON.stringify(corps), { status: statut }))

const appels = () => vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const afficher = (page: React.ReactNode) => render(<MemoryRouter>{page}</MemoryRouter>)

const releve = {
  id_releve: 1, id_affectation: 5, id_mission: 2, id_interimaire: 9, interimaire_nom: 'Marc Lacaze', entreprise: 'Boucherie Lafont',
  metier: 'Boucher', debut: '2026-11-02T08:00:00', fin: '2026-11-02T17:00:00', pause_minutes: 60, minutes: 480, statut: 'saisi',
  saisi_par: 'interimaire', saisi_le: '2026-11-03T08:00:00', valide_par: null, valide_le: null, motif_contestation: null,
  prevu_debut: '2026-11-02T08:00:00', prevu_fin: '2026-11-02T17:00:00',
}

describe('RelevesPage', () => {
  it('valide un relevé et affiche les heures manquantes', async () => {
    vi.mocked(fetch).mockImplementation((url, init) => {
      const u = String(url)
      if (init?.method === 'POST') return json({})
      if (u.includes('/releves/manquants'))
        return json([{ id_affectation: 8, id_mission: 3, id_interimaire: 4, interimaire_nom: 'Léa Roux', entreprise: 'Logis', metier: 'Cariste', debut: '2026-11-01T08:00:00', fin: '2026-11-01T16:00:00' }])
      return json([releve])
    })
    afficher(<RelevesPage />)
    expect(await screen.findByText('Heures non saisies (1)')).toBeTruthy()
    expect(screen.getByText('8 h 00 travaillées · prévu', { exact: false })).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Valider' }))
    await vi.waitFor(() => expect(appels()).toContain('POST /api/releves/1/valider'))
  })

  it('exige un motif pour contester', async () => {
    vi.mocked(fetch).mockImplementation((url, init) => (init?.method === 'POST' ? json({}) : String(url).includes('manquants') ? json([]) : json([releve])))
    afficher(<RelevesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Contester' }))
    const confirmer = screen.getAllByRole('button', { name: 'Contester' }).at(-1)!
    expect((confirmer as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText(/Motif/), { target: { value: 'Pause oubliée' } })
    fireEvent.click(confirmer)
    await vi.waitFor(() => expect(appels()).toContain('POST /api/releves/1/contester'))
  })
})

describe('DemandesPage', () => {
  it('accorde un acompte et traite un message', async () => {
    vi.mocked(fetch).mockImplementation((url, init) => {
      const u = String(url)
      if (init?.method === 'POST') return json({})
      if (u.includes('/acomptes'))
        return json([{ id_demande: 7, id_interimaire: 9, interimaire_nom: 'Marc Lacaze', montant_euros: 120, statut: 'en_attente', demande_le: '2026-11-03T08:00:00', traite_le: null, traite_par: null, motif_refus: null }])
      return json([{ id_message: 4, id_interimaire: 9, interimaire_nom: 'Marc Lacaze', contenu: 'Nouveau RIB', envoye_le: '2026-11-03T09:00:00', traite_le: null, traite_par: null }])
    })
    afficher(<DemandesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Accorder' }))
    await vi.waitFor(() => expect(appels()).toContain('POST /api/acomptes/7/accorder'))
    fireEvent.click(await screen.findByRole('button', { name: 'Marquer comme traité' }))
    await vi.waitFor(() => expect(appels()).toContain('POST /api/messages-recus/4/traiter'))
  })
})

describe('CarteAccesPortail', () => {
  it('montre le lien créé une seule fois', async () => {
    const acces = { id_acces: 1, libelle: 'Magasin', cree_le: '2026-11-01T08:00:00', expire_le: '2027-01-30T08:00:00', revoque_le: null, dernier_acces: null }
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST' ? json({ ...acces, lien: 'https://vyra.test/portail#acces=SECRET', envoye: false }) : json([]),
    )
    afficher(<CarteAccesPortail idEntreprise={3} />)
    fireEvent.click(await screen.findByRole('button', { name: "Créer un lien d'accès" }))
    expect(await screen.findByText('https://vyra.test/portail#acces=SECRET')).toBeTruthy()
    expect(appels()).toContain('POST /api/entreprises-utilisatrices/3/acces')
  })
})
