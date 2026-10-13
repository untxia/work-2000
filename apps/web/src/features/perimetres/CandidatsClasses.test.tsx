import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CandidatClasse, Perimetre } from '../../api/types'
import { CandidatsClasses } from './CandidatsClasses'

const perimetre: Perimetre = {
  id_perimetre: 3, metier: 'Boucher', code_rome: null, localisation: 'Pau', rayon_km: 30, experience_min: 2,
  experience_max: null, description: null, competences: [],
}

const candidat: CandidatClasse = {
  id_candidat: 1, prenom: 'Jean', nom: 'Dupont', email: 'jean@exemple.fr', localisation: 'Pau', titre_poste: 'Boucher',
  statut_disponibilite: 'immédiat', score: 86.4,
  criteres: {
    Localisation: { poids: 25, obtenu: 100, commentaire: 'habite Pau' },
    Compétences: { poids: 20, obtenu: 50, commentaire: 'une compétence sur deux' },
    Expérience: { poids: 20, obtenu: 10, commentaire: 'moins que demandé' },
  },
} as CandidatClasse

const json = (corps: unknown) => Promise.resolve(new Response(JSON.stringify(corps), { status: 200 }))
const urls = () => vi.mocked(fetch).mock.calls.map(([u]) => decodeURIComponent(String(u)))

function afficher() {
  render(
    <MemoryRouter>
      <CandidatsClasses perimetre={perimetre} />
    </MemoryRouter>,
  )
}

describe('CandidatsClasses — sans score affiché', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    vi.mocked(fetch).mockImplementation(() => json([candidat]))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('ne montre aucun chiffre de score, ni en liste ni dans le détail', async () => {
    afficher()
    await screen.findByText('Jean Dupont')
    expect(screen.queryByText(/86/)).toBeNull()
    expect(screen.queryByText(/score/i)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Pourquoi ce classement ?' }))
    expect(screen.getByText(/habite Pau/)).toBeTruthy()
    // appréciation en mots et symboles : correspond, en partie, ne correspond pas
    expect(screen.getByText(/Correspond/)).toBeTruthy()
    expect(screen.getByText(/En partie/)).toBeTruthy()
    expect(screen.getByText(/Ne correspond pas/)).toBeTruthy()
    expect(screen.queryByText(/%/)).toBeNull()
  })

  it('montre les candidats adaptés par défaut, tous sur demande (seuil interne)', async () => {
    afficher()
    await screen.findByText('Jean Dupont')
    expect(urls()[0]).toContain('seuil=60')

    fireEvent.change(screen.getByLabelText('Candidats montrés'), { target: { value: 'tous' } })
    await vi.waitFor(() => expect(urls().some((u) => u.includes('seuil=0'))).toBe(true))
  })
})
