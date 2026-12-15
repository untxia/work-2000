import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Obligation } from '../../api/obligations'
import { ObligationsPage } from './ObligationsPage'

const obligation = (surcharge: Partial<Obligation> = {}): Obligation => ({
  id_obligation: 4, id_affectation: 2, id_mission: 9, type_obligation: 'dpae', libelle: 'DPAE',
  description: "Déclaration préalable à l'embauche, avant le début de la mission", statut: 'a_faire',
  echeance: '2026-11-02T08:00:00', delai: 'bientot', derniere_minute: false, valide_le: null, valide_par: null,
  transmis_le: null, reference: null, interimaire_nom: 'Marc Lacaze', entreprise_nom: 'Boucherie Lafont', mission_metier: 'Boucher',
  mission_debut: '2026-11-02T08:00:00', contrat_statut: null, id_contrat: null, ...surcharge,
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

  describe('validation en lot', () => {
    const trois = [
      obligation({ id_obligation: 1, interimaire_nom: 'Ana Test' }),
      obligation({ id_obligation: 2, interimaire_nom: 'Ben Test', type_obligation: 'contrat_mission', libelle: 'Contrat de mission' }),
      obligation({ id_obligation: 3, interimaire_nom: 'Chloé Test', statut: 'valide' }), // déjà validée : pas de case
    ]

    it('est une liste (pas des cartes) avec une case par formalité à valider', async () => {
      vi.mocked(fetch).mockReturnValue(json(trois))
      afficher()
      await screen.findByText('Ana Test')
      expect(document.querySelector('table.defilante.liste-dense')).toBeTruthy()
      expect(screen.getAllByRole('checkbox', { name: /Sélectionner/ })).toHaveLength(2)
    })

    it('« Tout cocher » coche toutes les formalités à valider, puis les décoche', async () => {
      vi.mocked(fetch).mockReturnValue(json(trois))
      afficher()
      await screen.findByText('Ana Test')
      const bouton = () => screen.getByRole('button', { name: /Valider la sélection/ }) as HTMLButtonElement
      expect(bouton().disabled).toBe(true)

      fireEvent.click(screen.getByRole('checkbox', { name: /Tout cocher/ }))
      expect(bouton().textContent).toContain('(2)')
      expect(bouton().disabled).toBe(false)

      fireEvent.click(screen.getByRole('checkbox', { name: /Tout cocher/ }))
      expect(bouton().textContent).toContain('(0)')
    })

    it('valide toute la sélection après une seule confirmation', async () => {
      vi.mocked(fetch).mockImplementation((_url, init) =>
        init?.method === 'POST'
          ? json({ validees: [obligation({ id_obligation: 1, statut: 'valide' }), obligation({ id_obligation: 2, statut: 'valide' })], refusees: [] })
          : json(trois),
      )
      afficher()
      await screen.findByText('Ana Test')
      fireEvent.click(screen.getByRole('checkbox', { name: /Tout cocher/ }))
      fireEvent.click(screen.getByRole('button', { name: /Valider la sélection/ }))

      // rien ne part avant la confirmation
      expect(appels().some((a) => a.startsWith('POST'))).toBe(false)
      const dialogue = await screen.findByRole('dialog', { hidden: true })
      fireEvent.click(within(dialogue).getByRole('button', { name: 'Valider 2 formalités' }))

      expect(await screen.findByText(/2 formalités validées/)).toBeTruthy()
      const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
      expect(JSON.parse(String(options?.body))).toEqual({ ids: [1, 2] })
      expect(appels()).toContain('POST /api/obligations/valider-lot')
    })

    it('dit lesquelles n\u2019ont pas pu être validées, et pourquoi', async () => {
      vi.mocked(fetch).mockImplementation((_url, init) =>
        init?.method === 'POST'
          ? json({
              validees: [obligation({ id_obligation: 2, statut: 'valide' })],
              refusees: [{ id_obligation: 1, raison: 'DPAE impossible : le numéro de sécurité sociale de l\u2019intérimaire manque' }],
            })
          : json(trois),
      )
      afficher()
      await screen.findByText('Ana Test')
      fireEvent.click(screen.getByRole('checkbox', { name: /Tout cocher/ }))
      fireEvent.click(screen.getByRole('button', { name: /Valider la sélection/ }))
      fireEvent.click(within(await screen.findByRole('dialog', { hidden: true })).getByRole('button', { name: 'Valider 2 formalités' }))

      expect(await screen.findByText(/1 formalité validée\./)).toBeTruthy()
      expect(screen.getByText(/1 formalité n'a pas pu être validée/)).toBeTruthy()
      expect(screen.getByText(/DPAE de Ana Test : DPAE impossible/)).toBeTruthy()
    })
  })
})
