import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConfigurationMessagerie, Message } from '../../api/messages'
import { MessagesPage } from './MessagesPage'

const message = (surcharge: Partial<Message> = {}): Message => ({
  id_message: 7, id_envoi: null, destinataire_type: 'interimaire', destinataire_id: 3,
  destinataire_nom: 'Marc Lacaze', template_id: null, canal: 'email', objet: 'Bonjour',
  contenu: 'Votre mission est confirmée.', statut: 'a_valider', erreur: null, fournisseur: null,
  cree_le: '2026-10-12T10:00:00', envoye_le: null, ...surcharge,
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
