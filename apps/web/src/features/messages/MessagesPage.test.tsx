import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConfigurationMessagerie, Message } from '../../api/messages'
import { MessagesPage } from './MessagesPage'

const message = (surcharge: Partial<Message> = {}): Message => ({
  id_message: 7, id_envoi: null, id_lot: null, lot_contenu: null, lot_objet: null, destinataire_type: 'interimaire', destinataire_id: 3,
  destinataire_nom: 'Marc Lacaze', template_id: null, canal: 'email', objet: 'Bonjour',
  contenu: 'Votre mission est confirmée.', statut: 'a_valider', erreur: null, fournisseur: null,
  cree_le: '2026-10-12T10:00:00', envoye_le: null, reponse_le: null, ...surcharge,
})

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))

/** Simule l'API : la configuration, la liste des messages, et la réponse à une validation. */
function simulerApi(options: { configuration?: ConfigurationMessagerie; apresValidation?: Message } = {}) {
  const configuration = options.configuration ?? { fournisseur: 'smtp', canaux: ['email'] }
  vi.mocked(fetch).mockImplementation((url, init) => {
    const adresse = String(url)
    if (adresse.includes('/messages/configuration')) return json(configuration)
    if (init?.method === 'POST' && adresse.endsWith('/valider')) return json(options.apresValidation ?? message())
    if (init?.method === 'PATCH') return json(message())
    return json([message()])
  })
}

const appels = () => vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)

describe('MessagesPage', () => {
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

  it('affiche les messages à valider', async () => {
    simulerApi()
    render(<MessagesPage />)
    expect(await screen.findByText('Marc Lacaze')).toBeTruthy()
    expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('Votre mission est confirmée.')
  })

  it('coche tous les messages, puis les envoie après une seule confirmation', async () => {
    const deux = [message({ id_message: 7 }), message({ id_message: 8, destinataire_nom: 'Ana Test' })]
    vi.mocked(fetch).mockImplementation((url, init) => {
      const adresse = String(url)
      if (adresse.includes('/messages/configuration')) return json({ fournisseur: 'smtp', canaux: ['email'] })
      if (init?.method === 'POST' && adresse.endsWith('/valider-lot')) return json(deux.map((x) => ({ ...x, statut: 'envoye' })))
      return json(deux)
    })
    render(<MessagesPage />)
    await screen.findByText('Ana Test')
    fireEvent.click(screen.getByRole('checkbox', { name: /Tout cocher/ }))
    fireEvent.click(screen.getByRole('button', { name: /Valider la sélection \(2\)/ }))

    // rien ne part avant la confirmation
    expect(appels().some((a) => a.endsWith('/valider-lot'))).toBe(false)
    fireEvent.click(within(await screen.findByRole('dialog', { hidden: true })).getByRole('button', { name: 'Envoyer 2 messages' }))

    expect(await screen.findByText(/2 messages envoyés/)).toBeTruthy()
    const [, options] = vi.mocked(fetch).mock.calls.find(([u]) => String(u).endsWith('/valider-lot'))!
    expect(JSON.parse(String(options?.body))).toEqual({ ids: [7, 8] })
  })

  it("prépare les rappels de l'agent et dit combien sont à valider", async () => {
    simulerApi()
    vi.mocked(fetch).mockImplementation((url, init) => {
      const adresse = String(url)
      if (adresse.endsWith('/agent/rappels')) return json({ prepares: 2, ids_messages: [7, 8], ignores: { sans_consentement: 1 } })
      if (adresse.includes('/messages/configuration')) return json({ fournisseur: 'smtp', canaux: ['email'] })
      return json(init?.method === 'PATCH' ? message() : [message()])
    })
    render(<MessagesPage />)
    fireEvent.click(await screen.findByRole('button', { name: /Préparer les rappels de l'agent/ }))

    expect(await screen.findByText(/2 rappels préparés, à valider ci-dessous \(1 non relancé/)).toBeTruthy()
    expect(appels()).toContain('POST /api/agent/rappels')
  })

  it('prévient quand aucun fournisseur n\'est configuré', async () => {
    simulerApi({ configuration: { fournisseur: 'aucun', canaux: [] } })
    render(<MessagesPage />)
    expect(await screen.findByText(/Aucun fournisseur d'envoi n'est configuré/)).toBeTruthy()
  })

  it('valide d\'un clic sans modifier le message quand rien n\'a changé', async () => {
    simulerApi({ apresValidation: message({ statut: 'envoye', fournisseur: 'smtp', envoye_le: '2026-10-12T11:00:00' }) })
    render(<MessagesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Valider et envoyer' }))
    expect(await screen.findByText('Message envoyé à Marc Lacaze.')).toBeTruthy()
    expect(appels()).toContain('POST /api/messages/7/valider')
    expect(appels().some((a) => a.startsWith('PATCH'))).toBe(false)
  })

  it('enregistre d\'abord les retouches du texte, puis envoie', async () => {
    simulerApi({ apresValidation: message({ statut: 'envoye', fournisseur: 'smtp' }) })
    render(<MessagesPage />)
    const zone = await screen.findByLabelText('Message')
    fireEvent.change(zone, { target: { value: 'Texte retouché' } })
    fireEvent.click(screen.getByRole('button', { name: 'Valider et envoyer' }))
    await screen.findByText('Message envoyé à Marc Lacaze.')
    const sequence = appels().filter((a) => a.startsWith('PATCH') || a.endsWith('/valider'))
    expect(sequence).toEqual(['PATCH /api/messages/7', 'POST /api/messages/7/valider'])
  })

  it('affiche la raison quand l\'envoi échoue', async () => {
    simulerApi({
      apresValidation: message({
        statut: 'echec', erreur: "Marc Lacaze n'a pas donné son consentement pour être contacté",
      }),
    })
    render(<MessagesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Valider et envoyer' }))
    expect(await screen.findByText(/Envoi à Marc Lacaze impossible : .*consentement/)).toBeTruthy()
  })

  it('signale la simulation quand le fournisseur est le journal', async () => {
    simulerApi({
      configuration: { fournisseur: 'journal', canaux: ['email', 'sms', 'whatsapp'] },
      apresValidation: message({ statut: 'envoye', fournisseur: 'journal' }),
    })
    render(<MessagesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Valider et envoyer' }))
    expect(await screen.findByText(/simulation : rien n’est réellement parti/)).toBeTruthy()
  })
})

describe('MessagesPage — envoi groupé', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  const lot = [
    message({ id_message: 1, id_lot: 5, lot_contenu: 'Bonjour {prenom}, réunion lundi.', lot_objet: 'Réunion', destinataire_nom: 'Ana Test', contenu: 'Bonjour Ana, réunion lundi.' }),
    message({ id_message: 2, id_lot: 5, lot_contenu: 'Bonjour {prenom}, réunion lundi.', lot_objet: 'Réunion', destinataire_nom: 'Ben Test', contenu: 'Bonjour Ben, réunion lundi.' }),
    message({ id_message: 3, id_lot: 5, lot_contenu: 'Bonjour {prenom}, réunion lundi.', lot_objet: 'Réunion', destinataire_nom: 'Chloé Test', contenu: 'Bonjour Chloé, réunion lundi.' }),
    message({ id_message: 9, destinataire_nom: 'Marc Lacaze' }),
  ]

  const appels = () => vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)

  function simuler() {
    vi.mocked(fetch).mockImplementation((url, init) => {
      const adresse = String(url)
      if (adresse.includes('/messages/configuration')) return json({ fournisseur: 'smtp', canaux: ['email'] })
      if (init?.method === 'POST' && adresse.endsWith('/valider-lot')) {
        const ids = JSON.parse(String(init.body)).ids as number[]
        return json(ids.map((id) => message({ id_message: id, statut: 'envoye' })))
      }
      if (init?.method === 'PATCH') return json([])
      return json(lot)
    })
  }

  it('regroupe en une seule carte les messages d’un même lot, et garde une carte pour un message seul', async () => {
    simuler()
    render(<MessagesPage />)
    expect(await screen.findByText(/Message groupé · 3 personnes/)).toBeTruthy()
    expect(screen.getByText('Ana Test', { exact: false })).toBeTruthy()
    expect(screen.getByText('Marc Lacaze')).toBeTruthy() // message personnel : sa propre carte
    // le texte partagé est montré une fois, avec {prenom}
    expect(screen.getAllByDisplayValue('Bonjour {prenom}, réunion lundi.')).toHaveLength(1)
  })

  it('envoie d’un clic aux personnes cochées, après avoir retiré l’une d’elles', async () => {
    simuler()
    render(<MessagesPage />)
    await screen.findByText(/Message groupé/)
    fireEvent.click(screen.getByRole('checkbox', { name: /Chloé Test/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Valider et envoyer à 2 personnes' }))

    await vi.waitFor(() => expect(appels()).toContain('POST /api/messages/valider-lot'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([u]) => String(u).endsWith('/valider-lot'))!
    expect(JSON.parse(String(options?.body))).toEqual({ ids: [1, 2] })
  })

  it('réécrit le texte du lot avant l’envoi s’il a été modifié', async () => {
    simuler()
    render(<MessagesPage />)
    const texte = await screen.findByDisplayValue('Bonjour {prenom}, réunion lundi.')
    fireEvent.change(texte, { target: { value: 'Bonjour {prenom}, réunion mardi.' } })
    fireEvent.click(screen.getByRole('button', { name: /Valider et envoyer à 3 personnes/ }))

    await vi.waitFor(() => expect(appels()).toContain('PATCH /api/messages/lots/5'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'PATCH')!
    expect(JSON.parse(String(options?.body))).toMatchObject({ contenu: 'Bonjour {prenom}, réunion mardi.' })
  })
})
