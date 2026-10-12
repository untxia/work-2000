import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CandidatClasse, Perimetre } from '../../api/types'
import { EnvoyerProfilDialog } from './EnvoyerProfilDialog'

const candidat: CandidatClasse = {
  id_candidat: 7, prenom: 'Jean', nom: 'Dupont', titre_poste: 'Boucher', localisation: 'Pau',
  statut_disponibilite: 'immédiat', score: 86, criteres: {},
}
const perimetre: Perimetre = {
  id_perimetre: 1, metier: 'Boucher', code_rome: null, localisation: 'Pau', rayon_km: null,
  experience_min: null, experience_max: null, description: null, competences: [],
}
const entreprises = [
  { id_entreprise: 1, nom: 'Boucherie Lafont', accepte_profils: true, motif_refus: null, canal_prefere: 'sms' },
  { id_entreprise: 2, nom: 'Resto Dubois', accepte_profils: false, motif_refus: 'Complet', canal_prefere: null },
  { id_entreprise: 3, nom: 'Maison Roux', accepte_profils: true, motif_refus: null, canal_prefere: null },
]

/** Réponses de l'API selon l'adresse appelée. */
function simulerApi(options: { consentement: boolean; interditChez?: number }) {
  vi.mocked(fetch).mockImplementation((url, init) => {
    const adresse = String(url)
    const json = (corps: unknown, statut = 200) => Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))
    if (init?.method === 'POST') return json({ id_envoi: 1 }, 201)
    if (adresse.includes('/entreprises-utilisatrices/')) return json(entreprises)
    if (adresse.includes('/interdictions')) {
      return json(options.interditChez ? [{ id_interdiction: 1, id_entreprise: options.interditChez, raison: null }] : [])
    }
    return json({ ...candidat, consentement_envoi: options.consentement, canal_prefere: null })
  })
}

async function ouvrir(options: Parameters<typeof simulerApi>[0]) {
  simulerApi(options)
  const onEnvoye = vi.fn()
  render(<EnvoyerProfilDialog candidat={candidat} perimetre={perimetre} onFermer={vi.fn()} onEnvoye={onEnvoye} />)
  await screen.findByRole('option', { name: 'Resto Dubois' })
  return onEnvoye
}

const choisir = (nom: string) =>
  fireEvent.change(screen.getByLabelText('Entreprise utilisatrice'), {
    target: { value: String(entreprises.find((e) => e.nom === nom)!.id_entreprise) },
  })
const boutonEnvoyer = () => screen.getByRole('button', { name: 'Envoyer le profil' }) as HTMLButtonElement

describe('EnvoyerProfilDialog', () => {
  beforeAll(() => {
    // jsdom n'implémente pas l'élément <dialog> modal
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '')
    }
  })
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('désactive l\'envoi tant qu\'aucune entreprise n\'est choisie', async () => {
    await ouvrir({ consentement: true })
    expect(boutonEnvoyer().disabled).toBe(true)
  })

  it('autorise l\'envoi quand toutes les vérifications passent, avec le canal habituel de l\'entreprise', async () => {
    const onEnvoye = await ouvrir({ consentement: true })
    choisir('Boucherie Lafont')
    expect(await screen.findByText('Consentement du candidat')).toBeTruthy()
    expect((screen.getByLabelText('SMS') as HTMLInputElement).checked).toBe(true)
    expect(boutonEnvoyer().disabled).toBe(false)

    fireEvent.click(boutonEnvoyer())
    await vi.waitFor(() => expect(onEnvoye).toHaveBeenCalledWith('Profil de Jean Dupont envoyé à Boucherie Lafont.'))
  })

  it('bloque l\'envoi vers une entreprise qui refuse les profils, avec son motif', async () => {
    await ouvrir({ consentement: true })
    choisir('Resto Dubois')
    expect(await screen.findByText('L\'entreprise refuse les profils : Complet')).toBeTruthy()
    expect(boutonEnvoyer().disabled).toBe(true)
  })

  it('bloque l\'envoi sans consentement du candidat', async () => {
    await ouvrir({ consentement: false })
    choisir('Maison Roux')
    await screen.findByText('Aucune interdiction chez cette entreprise')
    expect(boutonEnvoyer().disabled).toBe(true)
  })

  it('bloque l\'envoi chez une entreprise où le candidat est interdit', async () => {
    await ouvrir({ consentement: true, interditChez: 3 })
    choisir('Maison Roux')
    await vi.waitFor(() => expect(boutonEnvoyer().disabled).toBe(true))
  })
})
