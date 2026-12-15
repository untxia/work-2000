import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PortailPage } from './PortailPage'

const json = (corps: unknown) => Promise.resolve(new Response(JSON.stringify(corps), { status: 200 }))

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  sessionStorage.clear()
  window.history.replaceState(null, '', '/portail')
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('PortailPage', () => {
  it('refuse un lien sans jeton', () => {
    render(<PortailPage />)
    expect(screen.getByText(/Ce lien n'est pas valide/)).toBeTruthy()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('utilise le jeton du fragment, pas celui de la connexion, puis le retire de l\'adresse', async () => {
    window.history.replaceState(null, '', '/portail#acces=JETON123')
    vi.mocked(fetch).mockImplementation((url) =>
      String(url).endsWith('/portail/moi') ? json({ nom: 'Boucherie Lafont', libelle_acces: null, acces_expire_le: '2027-01-30T08:00:00' }) : json([]),
    )
    render(<PortailPage />)
    expect(await screen.findByText('Portail — Boucherie Lafont')).toBeTruthy()
    const [, options] = vi.mocked(fetch).mock.calls[0]
    expect((options?.headers as Record<string, string>).Authorization).toBe('Bearer JETON123')
    expect(window.location.hash).toBe('')
  })

  it('envoie un besoin', async () => {
    window.history.replaceState(null, '', '/portail#acces=JETON123')
    vi.mocked(fetch).mockImplementation((url, init) =>
      init?.method === 'POST'
        ? json({})
        : String(url).endsWith('/portail/moi')
          ? json({ nom: 'Boucherie Lafont', libelle_acces: null, acces_expire_le: '2027-01-30T08:00:00' })
          : json([]),
    )
    render(<PortailPage />)
    fireEvent.change(await screen.findByLabelText('Métier'), { target: { value: 'Boucher' } })
    fireEvent.change(screen.getByLabelText('Lieu'), { target: { value: 'Pau' } })
    fireEvent.change(screen.getByLabelText('Début'), { target: { value: '2026-11-02T08:00' } })
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '2026-11-06T17:00' } })
    fireEvent.click(screen.getByRole('button', { name: "Envoyer à l'agence" }))
    await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
    expect(JSON.parse(String(options?.body))).toMatchObject({ metier: 'Boucher', date_debut: '2026-11-02T08:00:00', nombre_postes: 1 })
  })
})
