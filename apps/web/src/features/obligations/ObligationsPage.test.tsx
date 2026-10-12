import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Obligation } from '../../api/obligations'
import { ObligationsPage } from './ObligationsPage'

const obligation = (surcharge: Partial<Obligation> = {}): Obligation => ({
  id_obligation: 4, id_affectation: 2, id_mission: 9, type_obligation: 'dpae', libelle: 'DPAE',
  description: "Déclaration préalable à l'embauche, avant le début de la mission", statut: 'a_faire',
  echeance: '2026-11-02T08:00:00', delai: 'bientot', derniere_minute: false, valide_le: null, valide_par: null,
  transmis_le: null, reference: null, interimaire_nom: 'Marc Lacaze', entreprise_nom: 'Boucherie Lafont', mission_metier: 'Boucher',
  mission_debut: '2026-11-02T08:00:00', ...surcharge,
})

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))

const appels = () => vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)

function afficher() {
  render(
    <MemoryRouter>
      <ObligationsPage />
    </MemoryRouter>,
  )
}

describe('ObligationsPage', () => {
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

  it('affiche la formalité avec son délai en toutes lettres', async () => {
    vi.mocked(fetch).mockReturnValue(json([obligation({ delai: 'en_retard' })]))
    afficher()
    expect(await screen.findByText('DPAE')).toBeTruthy()
    expect(screen.getByText('En retard')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Boucher' }).getAttribute('href')).toBe('/missions/9')
  })

  it('valide d\'un clic', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST' ? json(obligation({ statut: 'valide' })) : json([obligation()]),
    )
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Valider' }))
    expect(await screen.findByText(/DPAE de Marc Lacaze validé\(e\)/)).toBeTruthy()
    expect(appels()).toContain('POST /api/obligations/4/valider')
  })

  it('affiche la raison quand la validation est refusée', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST'
        ? json({ detail: "DPAE impossible : le numéro de sécurité sociale de l'intérimaire manque" }, 409)
        : json([obligation()]),
    )
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Valider' }))
    expect(await screen.findByText(/numéro de sécurité sociale/)).toBeTruthy()
  })

  it('enregistre la transmission avec sa référence', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST' ? json(obligation({ statut: 'transmis' })) : json([obligation({ statut: 'valide' })]),
    )
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Marquer comme transmis' }))
    fireEvent.change(await screen.findByLabelText(/Référence/), { target: { value: 'AR-2026-77' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Marquer comme transmis' }).at(-1)!)

    await vi.waitFor(() => expect(appels()).toContain('POST /api/obligations/4/transmettre'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
    expect(JSON.parse(String(options?.body))).toEqual({ reference: 'AR-2026-77' })
  })
})

describe('ObligationsPage — dernière minute', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('signale une mission de dernière minute à traiter tout de suite', async () => {
    vi.mocked(fetch).mockReturnValue(json([obligation({ derniere_minute: true })]))
    afficher()
    expect(await screen.findByText('⚠ Dernière minute')).toBeTruthy()
  })

  it('ne signale rien pour une mission planifiée à l\'avance', async () => {
    vi.mocked(fetch).mockReturnValue(json([obligation({ derniere_minute: false })]))
    afficher()
    await screen.findByText('DPAE')
    expect(screen.queryByText('⚠ Dernière minute')).toBeNull()
  })
})
