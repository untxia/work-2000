import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CarteAcces } from './CarteAcces'

const json = (corps: unknown, statut = 200) => Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))
const appels = () => vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)

describe('CarteAcces', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('invite la personne et montre le lien à transmettre quand le mail n\'est pas parti', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST'
        ? json({ email: 'ana@exemple.fr', lien: 'https://vyra.test/reinitialiser?jeton=abc', compte_cree: true, mail_envoye: false, raison_mail: 'pas de consentement' }, 201)
        : json({ existe: false, actif: false, derniere_connexion: null, email: null }),
    )
    render(<CarteAcces type="interimaires" id={9} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Inviter à ouvrir son espace' }))
    await vi.waitFor(() => expect(appels()).toContain('POST /api/invitations/interimaires/9'))
    expect(await screen.findByText(/Le mail n'est pas parti \(pas de consentement\)/)).toBeTruthy()
    expect((screen.getByLabelText("Lien d'invitation") as HTMLInputElement).value).toBe('https://vyra.test/reinitialiser?jeton=abc')
  })

  it('coupe l\'accès sans rien supprimer', async () => {
    let actif = true
    vi.mocked(fetch).mockImplementation((_url, init) => {
      if (init?.method === 'PATCH') actif = false
      return json({ existe: true, actif, derniere_connexion: '2026-10-20T09:00:00', email: 'ana@exemple.fr' })
    })
    render(<CarteAcces type="candidats" id={4} />)
    expect(await screen.findByText(/Accès actif/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: "Couper l'accès" }))
    await vi.waitFor(() => expect(appels()).toContain('PATCH /api/invitations/candidats/4'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'PATCH')!
    expect(JSON.parse(String(options?.body))).toEqual({ actif: false })
    expect(await screen.findByText(/Accès coupé/)).toBeTruthy()
  })
})
