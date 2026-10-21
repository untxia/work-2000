import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Affectation } from '../../api/types'
import { AValiderPage } from './AValiderPage'

const proposition: Affectation = {
  id_affectation: 5, id_mission: 2, id_interimaire: 9, interimaire_nom: 'Léa Roux', mission_metier: 'Boucher',
  mission_debut: '2026-11-02T08:00:00', mission_fin: '2026-11-06T17:00:00', entreprise_nom: 'Boucherie Lafont',
  debut: '2026-11-02T08:00:00', fin: '2026-11-06T17:00:00', statut: 'propose', origine: 'agent', valide_le: null,
  alertes: ['Donnée manquante : RIB', "Pièce expirée : pièce d'identité"],
  motif: "Proposé par l'agent : habite Pau ; dossier complet",
  motif_absence: null, pause_minutes: 0, note: null,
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
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn())
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '')
    }
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('s\u2019ouvre en liste, avec le choix de passer en cartes', async () => {
    vi.mocked(fetch).mockReturnValue(json([proposition]))
    afficher()
    await screen.findByText('Léa Roux')
    expect(document.querySelector('table.liste-dense')).toBeTruthy()
    expect(document.querySelector('article.candidat')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Cartes/ }))
    expect(document.querySelector('table.liste-dense')).toBeNull()
    expect(document.querySelector('article.candidat')).toBeTruthy()
    expect(screen.getByText(/proposé par Agent IA/)).toBeTruthy()
  })

  it('coche tout et valide toutes les propositions après une seule confirmation', async () => {
    const autre = { ...proposition, id_affectation: 6, id_interimaire: 10, interimaire_nom: 'Ben Test' }
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST'
        ? json({ validees: [{ ...proposition, statut: 'valide' }, { ...autre, statut: 'valide' }], refusees: [] })
        : json([proposition, autre]),
    )
    afficher()
    await screen.findByText('Léa Roux')
    fireEvent.click(screen.getByRole('checkbox', { name: /Tout cocher/ }))
    expect(screen.getByRole('button', { name: /Valider la sélection \(2\)/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Valider la sélection/ }))

    // rien ne part avant la confirmation
    expect(vi.mocked(fetch).mock.calls.some(([, i]) => i?.method === 'POST')).toBe(false)
    const dialogue = await screen.findByRole('dialog', { hidden: true })
    fireEvent.click(within(dialogue).getByRole('button', { name: 'Valider 2 propositions' }))

    expect(await screen.findByText('2 propositions validées.')).toBeTruthy()
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
    expect(JSON.parse(String(options?.body))).toEqual({ ids: [5, 6] })
  })

  it('dit lesquelles n\u2019ont pas pu être validées, et pourquoi', async () => {
    const autre = { ...proposition, id_affectation: 6, id_interimaire: 10, interimaire_nom: 'Ben Test' }
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST'
        ? json({ validees: [{ ...proposition, statut: 'valide' }], refusees: [{ id_affectation: 6, raison: 'Tous les postes de la mission sont pourvus' }] })
        : json([proposition, autre]),
    )
    afficher()
    await screen.findByText('Léa Roux')
    fireEvent.click(screen.getByRole('checkbox', { name: /Tout cocher/ }))
    fireEvent.click(screen.getByRole('button', { name: /Valider la sélection/ }))
    fireEvent.click(within(await screen.findByRole('dialog', { hidden: true })).getByRole('button', { name: 'Valider 2 propositions' }))

    expect(await screen.findByText('1 proposition validée.')).toBeTruthy()
    expect(screen.getByText(/Ben Test sur Boucher : Tous les postes de la mission sont pourvus/)).toBeTruthy()
  })

  it('liste les propositions avec leur origine et les points à régulariser', async () => {
    vi.mocked(fetch).mockReturnValue(json([proposition]))
    afficher()
    expect(await screen.findByText('Léa Roux')).toBeTruthy()
    expect(screen.getByText('Agent IA')).toBeTruthy()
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
    expect(await screen.findByText(/Pourquoi cette proposition/)).toBeTruthy()
    expect(screen.getByText(/habite Pau ; dossier complet/)).toBeTruthy()
  })
})
