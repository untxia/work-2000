import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MesDemandesPage } from './MesDemandesPage'
import { MesDocumentsPage } from './MesDocumentsPage'
import { MesHeuresPage } from './MesHeuresPage'

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(statut === 204 ? null : JSON.stringify(corps), { status: statut }))

const appels = () => vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  // jsdom ne connaît pas <dialog>.showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const afficher = (page: React.ReactNode) => render(<MemoryRouter>{page}</MemoryRouter>)

const contrat = { id_contrat: 3, statut: 'a_signer', entreprise: 'Boucherie Lafont', metier: 'Boucher', debut: '2026-11-02T08:00:00', fin: '2026-11-06T17:00:00', signe_le: null }

describe('MesHeuresPage', () => {
  const creneau = (releve: unknown = null) => ({
    id_affectation: 5, metier: 'Boucher', entreprise: 'Boucherie Lafont', localisation: 'Pau',
    debut: '2026-11-02T08:00:00', fin: '2026-11-02T17:00:00', pause_minutes: 60, releve,
  })

  it('envoie les heures saisies', async () => {
    vi.mocked(fetch).mockImplementation((url, init) =>
      init?.method === 'PUT' ? json(creneau()) : String(url).includes('/moi/releves') ? json([creneau()]) : json({}),
    )
    afficher(<MesHeuresPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Saisir mes heures' }))
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer mes heures' }))
    await vi.waitFor(() => expect(appels()).toContain('PUT /api/moi/releves/5'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'PUT')!
    expect(JSON.parse(String(options?.body))).toEqual({ debut: '2026-11-02T08:00:00', fin: '2026-11-02T17:00:00', pause_minutes: 60 })
  })

  it('montre le motif d\'une contestation avec une icône et un libellé', async () => {
    const releve = {
      id_releve: 1, id_affectation: 5, debut: '2026-11-02T08:00:00', fin: '2026-11-02T17:00:00', pause_minutes: 60, minutes: 480,
      statut: 'conteste', saisi_par: 'interimaire', saisi_le: '2026-11-03T08:00:00', valide_par: null, valide_le: null,
      motif_contestation: 'Fin à 16h',
    }
    vi.mocked(fetch).mockImplementation(() => json([creneau(releve)]))
    afficher(<MesHeuresPage />)
    expect(await screen.findByText('Motif : Fin à 16h')).toBeTruthy()
    expect(screen.getByText(/Contestées : à corriger/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Corriger' })).toBeTruthy()
  })
})

describe('MesDocumentsPage', () => {
  it('signe un contrat : demande du code puis envoi des 6 chiffres', async () => {
    vi.mocked(fetch).mockImplementation((url, init) => {
      const u = String(url)
      if (init?.method === 'POST' && u.endsWith('/code')) return json(null, 204)
      if (init?.method === 'POST' && u.endsWith('/signer')) return json({ ...contrat, statut: 'signe', contenu: 'Texte' })
      if (u.endsWith('/moi/contrats/3')) return json({ ...contrat, contenu: 'Texte du contrat' })
      if (u.endsWith('/moi/contrats')) return json([contrat])
      return json([])
    })
    afficher(<MesDocumentsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Lire et signer' }))
    expect(await screen.findByText('Texte du contrat')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Recevoir mon code par mail' }))
    fireEvent.change(await screen.findByLabelText('Code reçu par mail'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Signer le contrat' }))
    await vi.waitFor(() => expect(appels()).toContain('POST /api/moi/contrats/3/signer'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([u]) => String(u).endsWith('/signer'))!
    expect(JSON.parse(String(options?.body))).toEqual({ code: '123456' })
  })

  it('ne propose pas la signature d\'un contrat déjà signé', async () => {
    vi.mocked(fetch).mockImplementation((url) =>
      String(url).endsWith('/moi/contrats') ? json([{ ...contrat, statut: 'signe', signe_le: '2026-10-30T10:00:00' }]) : json([]),
    )
    afficher(<MesDocumentsPage />)
    expect(await screen.findByText(/Signé le/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Lire et signer' })).toBeNull()
  })
})

describe('MesDemandesPage', () => {
  it('demande un acompte en euros entiers', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) => (init?.method === 'POST' ? json({}) : json([])))
    afficher(<MesDemandesPage />)
    fireEvent.change(await screen.findByLabelText('Montant en euros'), { target: { value: '150' } })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer ma demande' }))
    await vi.waitFor(() => expect(appels()).toContain('POST /api/moi/acomptes'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
    expect(JSON.parse(String(options?.body))).toEqual({ montant_euros: 150 })
  })

  it('écrit à l\'agence', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) => (init?.method === 'POST' ? json({}) : json([])))
    afficher(<MesDemandesPage />)
    fireEvent.change(await screen.findByLabelText('Votre message'), { target: { value: 'Je change de numéro' } })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
    await vi.waitFor(() => expect(appels()).toContain('POST /api/moi/messages-agence'))
  })
})
