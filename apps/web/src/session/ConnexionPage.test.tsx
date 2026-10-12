import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effacerJeton, lireJeton } from '../api/client'
import { ConnexionPage } from './ConnexionPage'

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))

function afficher() {
  render(
    <MemoryRouter initialEntries={['/connexion']}>
      <Routes>
        <Route path="/connexion" element={<ConnexionPage />} />
        <Route path="/" element={<p>Accueil</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

function remplir(email: string, motDePasse: string) {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: motDePasse } })
  fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
}

describe('ConnexionPage', () => {
  beforeEach(() => {
    effacerJeton()
    vi.stubGlobal('fetch', vi.fn())
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('enregistre le jeton puis ouvre l\'accueil', async () => {
    vi.mocked(fetch).mockReturnValue(
      json({ jeton: 'jeton-123', nom: 'Marie B.', email: 'marie@exemple.fr', role: 'recruteur' }),
    )
    afficher()
    remplir('marie@exemple.fr', 'un-mot-de-passe-solide')
    expect(await screen.findByText('Accueil')).toBeTruthy()
    expect(lireJeton()).toBe('jeton-123')
    const [url, options] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('/api/auth/connexion')
    expect(JSON.parse(String(options?.body))).toEqual({ email: 'marie@exemple.fr', mot_de_passe: 'un-mot-de-passe-solide' })
  })

  it('affiche le refus de l\'API sans enregistrer de jeton', async () => {
    vi.mocked(fetch).mockReturnValue(json({ detail: 'Email ou mot de passe incorrect' }, 401))
    afficher()
    remplir('marie@exemple.fr', 'mauvais')
    expect(await screen.findByText('Email ou mot de passe incorrect')).toBeTruthy()
    expect(lireJeton()).toBeNull()
  })
})
