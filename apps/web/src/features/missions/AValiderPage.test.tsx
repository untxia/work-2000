import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Affectation } from '../../api/types'
import { AValiderPage } from './AValiderPage'

const proposition: Affectation = {
  id_affectation: 5, id_mission: 2, id_interimaire: 9, interimaire_nom: 'Léa Roux', mission_metier: 'Boucher',
  mission_debut: '2026-11-02T08:00:00', mission_fin: '2026-11-06T17:00:00', entreprise_nom: 'Boucherie Lafont',
  debut: '2026-11-02T08:00:00', fin: '2026-11-06T17:00:00', statut: 'propose', origine: 'agent', valide_le: null,
  alertes: ['Donnée manquante : RIB', "Pièce expirée : pièce d'identité"],
  motif: "Proposé par l'agent (70 points) : habite Pau (+40) ; dossier complet (+30)",
  motif_absence: null,
}

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))

function afficher() {
  render(
    <MemoryRouter>
      <AValiderPage />
    </MemoryRouter>,
  )
}

describe('AValiderPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('liste les propositions avec leur origine et les points à régulariser', async () => {
    vi.mocked(fetch).mockReturnValue(json([proposition]))
    afficher()
    expect(await screen.findByText('Léa Roux')).toBeTruthy()
    expect(screen.getByText(/proposé par Agent IA/)).toBeTruthy()
    expect(screen.getByText('Donnée manquante : RIB')).toBeTruthy()
  })

  it('indique quand il n\'y a rien à valider', async () => {
    vi.mocked(fetch).mockReturnValue(json([]))
    afficher()
    expect(await screen.findByText('Aucune proposition en attente.')).toBeTruthy()
  })

  it('valide d\'un clic, puis recharge la liste et confirme avec les alertes', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) => {
      if (init?.method === 'POST') return json({ ...proposition, statut: 'valide' })
      return json(vi.mocked(fetch).mock.calls.some(([, i]) => i?.method === 'POST') ? [] : [proposition])
    })
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Valider' }))

    expect(await screen.findByText(/Léa Roux est validé\(e\)\. À régulariser/)).toBeTruthy()
    expect(await screen.findByText('Aucune proposition en attente.')).toBeTruthy()
    const appels = vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)
    expect(appels).toContain('POST /api/affectations/5/valider')
  })

  it('affiche la raison du refus de l\'API quand la validation échoue', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST'
        ? json({ detail: "L'intérimaire est déjà pris sur ce créneau" }, 409)
        : json([proposition]),
    )
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Valider' }))
    expect(await screen.findByText("L'intérimaire est déjà pris sur ce créneau")).toBeTruthy()
  })
})

describe('AValiderPage — explicabilité', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('explique pourquoi l\'agent a fait cette proposition', async () => {
    vi.mocked(fetch).mockReturnValue(json([proposition]))
    afficher()
    expect(await screen.findByText('Pourquoi cette proposition')).toBeTruthy()
    expect(screen.getByText(/habite Pau \(\+40\)/)).toBeTruthy()
  })
})
