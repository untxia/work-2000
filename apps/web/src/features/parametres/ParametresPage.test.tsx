import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProfilProvider } from '../../session/Session'
import { ParametresPage } from './ParametresPage'

const apprentissage = {
  criteres: [
    { code: 'ville', libelle: 'Même ville que la mission', depart: 40, poids: 47.3, observations: 6 },
    { code: 'dossier', libelle: 'Dossier complet', depart: 30, poids: 30, observations: 0 },
  ],
  decisions: { validee: 5, refusee: 1 },
  total: 6,
  derniere: '2026-11-20T10:00:00',
}

describe('ParametresPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify(apprentissage), { status: 200 }))))
    localStorage.clear()
    for (const a of ['data-theme', 'data-relief', 'data-taille', 'data-contraste', 'data-mouvement', 'data-espacement', 'data-apercu', 'data-fond', 'data-flou', 'data-fond-intensite']) {
      document.documentElement.removeAttribute(a)
    }
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  const racine = document.documentElement

  function afficher() {
    render(
      <MemoryRouter>
        <ProfilProvider value={{ email: 'a@x.fr', nom: 'Admin', role: 'admin', via: 'jeton' }}>
          <ParametresPage />
        </ProfilProvider>
      </MemoryRouter>,
    )
  }

  it('change le thème et le mémorise', () => {
    afficher()
    fireEvent.click(screen.getByLabelText('Sombre'))
    expect(racine.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem('work2000.theme')).toBe('sombre')
    fireEvent.click(screen.getByLabelText('Comme mon appareil'))
    expect(racine.hasAttribute('data-theme')).toBe(false)
  })

  it('active et coupe le relief', () => {
    afficher()
    // « Activé » / « Désactivé » existent aussi pour l'aperçu au survol : le relief est le premier groupe
    fireEvent.click(screen.getAllByLabelText('Désactivé')[0])
    expect(racine.hasAttribute('data-relief')).toBe(false)
    fireEvent.click(screen.getAllByLabelText('Activé')[0])
    expect(racine.getAttribute('data-relief')).toBe('on')
  })

  it('coupe l’aperçu au survol', () => {
    afficher()
    fireEvent.click(screen.getAllByLabelText('Désactivé')[1])
    expect(racine.getAttribute('data-apercu')).toBe('non')
  })

  it('applique les préférences d\'accessibilité', () => {
    afficher()
    fireEvent.click(screen.getByLabelText('Très grande'))
    expect(racine.getAttribute('data-taille')).toBe('tres-grande')

    fireEvent.click(screen.getByLabelText(/Renforcé/))
    expect(racine.getAttribute('data-contraste')).toBe('eleve')

    fireEvent.click(screen.getByLabelText('Réduites'))
    expect(racine.getAttribute('data-mouvement')).toBe('reduit')

    fireEvent.click(screen.getByLabelText('Aéré'))
    expect(racine.getAttribute('data-espacement')).toBe('large')
  })

  it('reprend les choix déjà faits', () => {
    localStorage.setItem('work2000.taille', 'grande')
    afficher()
    expect((screen.getByLabelText('Grande') as HTMLInputElement).checked).toBe(true)
  })

  it('indique le produit et le client', () => {
    afficher()
    expect(screen.getByText('Vyra')).toBeTruthy()
  })

  it('propose les fichiers du logo et le lien vers la 3D', () => {
    afficher()
    expect(screen.getByRole('link', { name: /logo en 3D et en réalité virtuelle/ }).getAttribute('href')).toBe('/experience')
    const blanc = screen.getByRole('link', { name: 'Logo, blanc' })
    expect(blanc.getAttribute('href')).toBe('/marque/logo-blanc.svg')
    expect(blanc.hasAttribute('download')).toBe(true)
  })

  it('choisit l’image de fond et son flou', () => {
    afficher()
    // l'illustration est active par défaut dans l'application ; ici on part d'un document vierge
    fireEvent.click(screen.getByLabelText(/Aucune image/))
    expect(racine.hasAttribute('data-fond')).toBe(false)
    fireEvent.click(screen.getByLabelText(/Illustration Vyra/))
    expect(racine.getAttribute('data-fond')).toBe('illustration')

    fireEvent.click(screen.getByLabelText('Fort'))
    expect(racine.getAttribute('data-flou')).toBe('fort')
  })

  it('refuse un fichier qui n’est pas une image', async () => {
    afficher()
    const champ = screen.getByLabelText(/Choisir une photo/)
    const fichier = new File(['texte'], 'notes.txt', { type: 'text/plain' })
    fireEvent.change(champ, { target: { files: [fichier] } })
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toMatch(/n'est pas une image/)
  })

  it('règle la visibilité de l’image derrière le contenu', () => {
    afficher()
    fireEvent.click(screen.getByLabelText('Marquée'))
    expect(racine.getAttribute('data-fond-intensite')).toBe('marquee')
    fireEvent.click(screen.getByLabelText('Discrète'))
    expect(racine.hasAttribute('data-fond-intensite')).toBe(false) // discrète = valeur par défaut
  })

  it('choisit le décor de saison de l’en-tête et le mémorise', () => {
    afficher()
    fireEvent.change(screen.getByLabelText('Décor de l\'en-tête'), { target: { value: 'octobre' } })
    expect(localStorage.getItem('work2000.saison')).toBe('octobre')
    fireEvent.change(screen.getByLabelText('Décor de l\'en-tête'), { target: { value: 'auto' } })
    expect(localStorage.getItem('work2000.saison')).toBeNull()
  })

  it('montre ce que l’agent a appris, en toutes lettres', async () => {
    afficher()
    expect(await screen.findByText(/6 décisions apprises/)).toBeTruthy()
    expect(screen.getByText(/5 propositions validées/)).toBeTruthy()
    expect(screen.getByText('▲ monte de 7')).toBeTruthy()
    expect(screen.getByText('inchangé')).toBeTruthy()
  })

  it('laisse un administrateur faire apprendre l’agent de l’historique', async () => {
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: "Apprendre de l'historique" }))
    await vi.waitFor(() =>
      expect(vi.mocked(fetch).mock.calls.some(([u, i]) => String(u).endsWith('/agent/apprentissage/rejouer') && i?.method === 'POST')).toBe(true),
    )
  })
})
