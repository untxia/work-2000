import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChampMotDePasse } from '../components/ChampMotDePasse'
import { ConnexionPage } from './ConnexionPage'
import { MotDePasseOubliePage } from './MotDePasseOubliePage'
import { ReinitialisationPage } from './ReinitialisationPage'

const json = (corps: unknown, statut = 200) => Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))

function Essai() {
  const [valeur, setValeur] = useState('secret-123')
  return <ChampMotDePasse id="mdp" libelle="Mot de passe" autoComplete="current-password" value={valeur} onChange={setValeur} />
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ChampMotDePasse', () => {
  it('masque le mot de passe, puis l’affiche avec l’œil', () => {
    render(<Essai />)
    const champ = screen.getByLabelText('Mot de passe') as HTMLInputElement
    expect(champ.type).toBe('password')

    fireEvent.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }))
    expect(champ.type).toBe('text')
    expect(champ.value).toBe('secret-123')
    expect(screen.getByRole('button', { name: 'Masquer le mot de passe' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Masquer le mot de passe' }))
    expect(champ.type).toBe('password')
  })
})

describe('page de connexion', () => {
  it('propose l’œil et le lien « Mot de passe oublié ? »', () => {
    render(
      <MemoryRouter>
        <ConnexionPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Afficher le mot de passe' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Mot de passe oublié ?' }).getAttribute('href')).toBe('/mot-de-passe-oublie')
  })
})

describe('MotDePasseOubliePage', () => {
  it('envoie l’email et affiche la réponse neutre de l’API', async () => {
    vi.mocked(fetch).mockReturnValue(json({ message: 'Si un compte existe avec cet email, un message vient de lui être envoyé.' }, 202))
    render(
      <MemoryRouter>
        <MotDePasseOubliePage />
      </MemoryRouter>,
    )
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'marie@exemple.fr' } })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' }))

    expect(await screen.findByText(/Si un compte existe/)).toBeTruthy()
    const [url, options] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('/api/auth/mot-de-passe-oublie')
    expect(JSON.parse(String(options?.body))).toEqual({ email: 'marie@exemple.fr' })
  })
})

describe('ReinitialisationPage', () => {
  function afficher(adresse: string) {
    render(
      <MemoryRouter initialEntries={[adresse]}>
        <Routes>
          <Route path="/reinitialiser" element={<ReinitialisationPage />} />
          <Route path="/connexion" element={<p>Connexion</p>} />
        </Routes>
      </MemoryRouter>,
    )
  }

  it('refuse un lien sans jeton', () => {
    afficher('/reinitialiser')
    expect(screen.getByText(/Ce lien est incomplet/)).toBeTruthy()
  })

  it('n’envoie rien si les deux mots de passe diffèrent', () => {
    afficher('/reinitialiser?jeton=abc')
    fireEvent.change(screen.getByLabelText(/Nouveau mot de passe/), { target: { value: 'un-mot-de-passe-solide' } })
    fireEvent.change(screen.getByLabelText('Confirmez le mot de passe'), { target: { value: 'autre-chose-du-tout' } })
    expect(screen.getByText(/ne sont pas identiques/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Changer le mot de passe' }) as HTMLButtonElement).disabled).toBe(true)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('change le mot de passe avec le jeton du lien', async () => {
    vi.mocked(fetch).mockReturnValue(Promise.resolve(new Response(null, { status: 204 })))
    afficher('/reinitialiser?jeton=abc')
    fireEvent.change(screen.getByLabelText(/Nouveau mot de passe/), { target: { value: 'un-mot-de-passe-solide' } })
    fireEvent.change(screen.getByLabelText('Confirmez le mot de passe'), { target: { value: 'un-mot-de-passe-solide' } })
    fireEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }))

    expect(await screen.findByText(/Votre mot de passe est changé/)).toBeTruthy()
    const [url, options] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('/api/auth/reinitialiser')
    expect(JSON.parse(String(options?.body))).toEqual({ jeton: 'abc', mot_de_passe: 'un-mot-de-passe-solide' })
  })

  it('montre le refus de l’API pour un lien expiré et propose de refaire une demande', async () => {
    vi.mocked(fetch).mockReturnValue(json({ detail: 'Ce lien est invalide ou a expiré : refaites une demande' }, 400))
    afficher('/reinitialiser?jeton=vieux')
    fireEvent.change(screen.getByLabelText(/Nouveau mot de passe/), { target: { value: 'un-mot-de-passe-solide' } })
    fireEvent.change(screen.getByLabelText('Confirmez le mot de passe'), { target: { value: 'un-mot-de-passe-solide' } })
    fireEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }))

    expect(await screen.findByText(/invalide ou a expiré/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Refaire une demande/ })).toBeTruthy()
  })
})
