import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Echeance, Echeances } from '../../api/rgpd'
import type { Profil } from '../../api/auth'
import { ProfilProvider } from '../../session/Session'
import { ConformitePage } from './ConformitePage'

const admin: Profil = { email: 'a@a.fr', nom: 'Admin', role: 'admin', via: 'jeton' }

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))

const echeance = (surcharge: Partial<Echeance> = {}): Echeance => ({
  type: 'interimaire', id: 3, nom: 'Marc Lacaze', dernier_contact: '2024-09-01T10:00:00',
  prevenu_le: null, suppression_possible_le: '2026-09-01T10:00:00', ...surcharge,
})
const etat = (a_prevenir: Echeance[], a_supprimer: Echeance[]): Echeances => ({
  retention_jours: 730, preavis_jours: 30, a_prevenir, a_supprimer,
})

function afficher(profil: Profil = admin) {
  render(
    <MemoryRouter>
      <ProfilProvider value={profil}>
        <ConformitePage />
      </ProfilProvider>
    </MemoryRouter>,
  )
}

describe('ConformitePage', () => {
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

  it('indique quand personne n\'est concerné', async () => {
    vi.mocked(fetch).mockReturnValue(json(etat([], [])))
    afficher()
    expect(await screen.findByText('Personne à prévenir.')).toBeTruthy()
    expect(screen.getByText('Aucune suppression en attente.')).toBeTruthy()
  })

  it('prépare le message de prévenance, à valider dans la file des messages', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST' ? json({ id_message: 4, statut: 'a_valider' }, 201) : json(etat([echeance()], [])),
    )
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Préparer le message' }))
    expect(await screen.findByText(/Message de prévenance préparé pour Marc Lacaze/)).toBeTruthy()
    const appels = vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)
    expect(appels).toContain('POST /api/rgpd/prevenances/preparer')
  })

  it('enregistre d\'un clic une prévenance faite autrement', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST' ? json(echeance({ prevenu_le: '2026-10-12T10:00:00' })) : json(etat([echeance()], [])),
    )
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Déjà prévenu' }))
    expect(await screen.findByText(/Marc Lacaze est enregistré\(e\) comme prévenu\(e\)/)).toBeTruthy()
    const appels = vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)
    expect(appels).toContain('POST /api/rgpd/prevenances')
  })

  it('ne supprime qu\'après confirmation, en désactivant la simulation', async () => {
    const prevenue = echeance({ prevenu_le: '2026-08-01T10:00:00' })
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST' ? json([prevenue]) : json(etat([], [prevenue])),
    )
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: /Supprimer ces 1 personne/ }))

    // rien n'est supprimé tant que la confirmation n'est pas donnée
    expect(vi.mocked(fetch).mock.calls.some(([, i]) => i?.method === 'POST')).toBe(false)

    // double validation : le bouton reste bloqué tant que la case n'est pas cochée
    const confirmer = await screen.findByRole('button', { name: 'Supprimer définitivement' })
    expect(confirmer).toHaveProperty('disabled', true)
    expect(vi.mocked(fetch).mock.calls.some(([, i]) => i?.method === 'POST')).toBe(false)
    fireEvent.click(screen.getByLabelText(/Je confirme la suppression définitive de 1 personne/))
    fireEvent.click(confirmer)
    expect(await screen.findByText(/1 personne supprimée/)).toBeTruthy()
    const appels = vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)
    expect(appels).toContain('POST /api/rgpd/purge?simuler=false')
  })
})

describe('ConformitePage selon le rôle', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('n\'offre pas la suppression définitive à un recruteur', async () => {
    const prevenue = echeance({ prevenu_le: '2026-08-01T10:00:00' })
    vi.mocked(fetch).mockReturnValue(json(etat([], [prevenue])))
    afficher({ email: 'r@r.fr', nom: 'Recruteur', role: 'recruteur', via: 'jeton' })
    expect(await screen.findByText(/réservée aux administrateurs/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Supprimer ces/ })).toBeNull()
  })
})
