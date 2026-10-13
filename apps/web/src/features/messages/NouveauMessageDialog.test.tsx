import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Apercu, Suggestion } from '../../api/messages'
import { NouveauMessageDialog } from './NouveauMessageDialog'

const mission = {
  id_mission: 7, id_entreprise: 1, entreprise_nom: 'Boucherie Lafont', metier: 'Boucher', localisation: 'Pau',
  date_debut: '2026-11-02T08:00:00', date_fin: '2026-11-06T17:00:00', nombre_postes: 2, statut: 'ajoutee',
}

const suggestion = (id: number, nom: string, surcharge: Partial<Suggestion> = {}): Suggestion => ({
  type: 'interimaire', id, nom, points: 80, raisons: ['habite Pau comme la mission (+40)'], contactable: true,
  ...surcharge,
})

const apercu: Apercu = {
  nombre: 2, destinataire_nom: 'Nadia Benali', canal: 'sms', objet: 'Mission disponible : Boucher',
  contenu: 'Bonjour Nadia,\n\nUne mission de Boucher est disponible.', non_contactables: [],
}

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))

function simulerApi() {
  vi.mocked(fetch).mockImplementation((url, init) => {
    const cle = `${init?.method ?? 'GET'} ${String(url).replace('/api', '').split('?')[0]}`
    if (cle === 'GET /messages/modeles') return json([])
    if (cle === 'GET /missions/') return json([mission])
    if (cle === 'GET /messages/suggestions') {
      return json([
        suggestion(1, 'Nadia Benali'),
        suggestion(2, 'Julie Moreau'),
        suggestion(3, 'Hugo Perret', { contactable: false }),
      ])
    }
    if (cle === 'POST /messages/apercu') return json(apercu)
    if (cle === 'POST /messages/') return json([], 201)
    if (cle === 'GET /interimaires/') {
      return json([
        { id_interimaire: 1, prenom: 'Nadia', nom: 'Benali', consentement_contact: true },
        { id_interimaire: 2, prenom: 'Julie', nom: 'Moreau', consentement_contact: true },
      ])
    }
    return json([])
  })
}

const corpsEnvoye = () => {
  const [, options] = vi.mocked(fetch).mock.calls.find(([u, i]) => i?.method === 'POST' && String(u) === '/api/messages/')!
  return JSON.parse(String(options?.body))
}

describe('NouveauMessageDialog', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '')
    }
    simulerApi()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('annonce une mission aux personnes suggérées par l\'agent, en un clic', async () => {
    const onTermine = vi.fn()
    render(<NouveauMessageDialog onFermer={() => {}} onTermine={onTermine} />)

    fireEvent.change(await screen.findByLabelText('Mission à annoncer'), { target: { value: '7' } })
    expect(await screen.findByText(/Nadia Benali/)).toBeTruthy()
    // la personne sans consentement est signalée et non cochable
    expect(screen.getByLabelText(/Hugo Perret/)).toHaveProperty('disabled', true)
    expect(await screen.findByText(/Aperçu pour Nadia Benali/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer à 2 personnes' }))
    await vi.waitFor(() => expect(onTermine).toHaveBeenCalled())
    expect(corpsEnvoye()).toMatchObject({
      destinataires: [
        { type: 'interimaire', id: 1 },
        { type: 'interimaire', id: 2 },
      ],
      modele: 'annonce_mission',
      id_mission: 7,
      valider: true,
    })
  })

  it('permet de retirer une personne suggérée avant l\'envoi', async () => {
    render(<NouveauMessageDialog onFermer={() => {}} onTermine={() => {}} />)
    fireEvent.change(await screen.findByLabelText('Mission à annoncer'), { target: { value: '7' } })
    fireEvent.click(await screen.findByLabelText(/Julie Moreau/))
    expect(await screen.findByRole('button', { name: 'Envoyer à 1 personne' })).toBeTruthy()
  })

  it('prépare pour relecture sans envoyer', async () => {
    render(<NouveauMessageDialog onFermer={() => {}} onTermine={() => {}} />)
    fireEvent.change(await screen.findByLabelText('Mission à annoncer'), { target: { value: '7' } })
    await screen.findByText(/Aperçu pour/)
    fireEvent.click(screen.getByRole('button', { name: 'Préparer pour relecture' }))
    await vi.waitFor(() => expect(corpsEnvoye().valider).toBe(false))
  })

  it('envoie un message libre à plusieurs personnes choisies', async () => {
    render(<NouveauMessageDialog onFermer={() => {}} onTermine={() => {}} />)
    fireEvent.change(await screen.findByLabelText('Que voulez-vous envoyer ?'), { target: { value: 'autre' } })
    fireEvent.click(await screen.findByLabelText('Tous'))
    fireEvent.change(screen.getByLabelText('Message *'), { target: { value: 'Réunion lundi 9h' } })

    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer à 2 personnes' }))
    await vi.waitFor(() => expect(corpsEnvoye().valider).toBe(true))
    expect(corpsEnvoye()).toMatchObject({ contenu: 'Réunion lundi 9h' })
    expect(corpsEnvoye().destinataires).toHaveLength(2)
  })

  it('n\'envoie rien tant que personne n\'est choisi ou que le message est vide', async () => {
    render(<NouveauMessageDialog onFermer={() => {}} onTermine={() => {}} />)
    fireEvent.change(await screen.findByLabelText('Que voulez-vous envoyer ?'), { target: { value: 'autre' } })
    const bouton = await screen.findByRole('button', { name: /Envoyer à/ })
    expect(bouton).toHaveProperty('disabled', true)
  })
})
