import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Indisponibilite } from '../../api/types'
import { IndisponibilitesInterimaire } from './IndisponibilitesInterimaire'

const indispo = (surcharge: Partial<Indisponibilite> = {}): Indisponibilite => ({
  id_indisponibilite: 4, id_interimaire: 9, debut: '2026-11-02T00:00:00', fin: '2026-11-07T00:00:00', motif: 'Congés',
  ...surcharge,
})

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(statut === 204 ? null : JSON.stringify(corps), { status: statut }))

const appels = () => vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)

describe('IndisponibilitesInterimaire', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('affiche la période avec le dernier jour inclus', async () => {
    vi.mocked(fetch).mockImplementation(() => json([indispo()]))
    render(<IndisponibilitesInterimaire idInterimaire={9} />)
    // la fin est exclue (7 novembre à minuit) : le dernier jour indisponible est le 6
    expect(await screen.findByText(/Du 02\/11\/2026 au 06\/11\/2026/)).toBeTruthy()
    expect(screen.getByText(/Congés/)).toBeTruthy()
  })

  it('déclare une période en incluant le dernier jour', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) => (init?.method === 'POST' ? json(indispo(), 201) : json([])))
    render(<IndisponibilitesInterimaire idInterimaire={9} />)
    await screen.findByText(/Aucune indisponibilité déclarée/)

    fireEvent.change(screen.getByLabelText('Du'), { target: { value: '2026-11-02' } })
    fireEvent.change(screen.getByLabelText('Au (inclus)'), { target: { value: '2026-11-06' } })
    fireEvent.change(screen.getByLabelText(/Motif/), { target: { value: 'Autre emploi' } })
    fireEvent.click(screen.getByRole('button', { name: 'Déclarer' }))

    await vi.waitFor(() => expect(appels()).toContain('POST /api/interimaires/9/indisponibilites'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
    expect(JSON.parse(String(options?.body))).toEqual({
      debut: '2026-11-02T00:00:00', fin: '2026-11-07T00:00:00', motif: 'Autre emploi',
    })
  })

  it('retire une période', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'DELETE' ? json(null, 204) : json([indispo()]),
    )
    render(<IndisponibilitesInterimaire idInterimaire={9} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Retirer' }))
    await vi.waitFor(() => expect(appels()).toContain('DELETE /api/interimaires/9/indisponibilites/4'))
  })
})
