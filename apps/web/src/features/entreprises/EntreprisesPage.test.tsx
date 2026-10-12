import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Entreprise } from '../../api/types'
import { EntreprisesPage } from './EntreprisesPage'

const entreprise = (surcharge: Partial<Entreprise> = {}): Entreprise => ({
  id_entreprise: 1, nom: 'Boucherie Lafont', secteur: 'Boucherie', localisation: 'Pau', adresse: null,
  email_contact: 'rh@lafont.fr', accepte_profils: true, motif_refus: null, canal_prefere: null, ...surcharge,
})

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))

const appels = () => vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)

describe('EntreprisesPage', () => {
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

  it('affiche le motif d\'une entreprise qui refuse les profils', async () => {
    vi.mocked(fetch).mockReturnValue(
      json([entreprise(), entreprise({ id_entreprise: 2, nom: 'Resto Dubois', accepte_profils: false, motif_refus: 'Complet' })]),
    )
    render(<EntreprisesPage />)
    expect(await screen.findByText('Resto Dubois')).toBeTruthy()
    expect(screen.getByText('Motif : Complet')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Réactiver' })).toBeTruthy()
  })

  it('refuse les profils avec un motif', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST' ? json(entreprise({ accepte_profils: false })) : json([entreprise()]),
    )
    render(<EntreprisesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Refuser les profils' }))
    fireEvent.change(await screen.findByLabelText('Motif (facultatif)'), { target: { value: 'Pas de besoin' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Refuser les profils' }).at(-1)!)

    await vi.waitFor(() => expect(appels()).toContain('POST /api/entreprises-utilisatrices/1/refuser'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
    expect(JSON.parse(String(options?.body))).toEqual({ motif: 'Pas de besoin' })
  })

  it('réactive une entreprise d\'un clic', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'PATCH' ? json(entreprise()) : json([entreprise({ accepte_profils: false })]),
    )
    render(<EntreprisesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Réactiver' }))
    await vi.waitFor(() => expect(appels()).toContain('PATCH /api/entreprises-utilisatrices/1'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'PATCH')!
    expect(JSON.parse(String(options?.body))).toEqual({ accepte_profils: true })
  })
})
