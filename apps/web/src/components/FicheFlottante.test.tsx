import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { viderCacheApercu } from '../features/apercu/chargeurs'
import { FicheFlottante } from './FicheFlottante'

const json = (corps: unknown) => Promise.resolve(new Response(JSON.stringify(corps), { status: 200 }))

const interimaire = {
  id_interimaire: 12, prenom: 'Nadia', nom: 'Benali', email: 'nadia@exemple.fr', telephone: '0600000000',
  localisation: 'Pau', canal_prefere: 'sms', consentement_contact: true, permis_conduire: 'B',
  rib_masque: 'FR76 •••• 1189', numero_secu_masque: '2 90 •••• 14', date_dernier_contact: '2026-10-13T08:00:00',
}

function simulerApi() {
  vi.mocked(fetch).mockImplementation((url) => {
    const adresse = String(url).replace('/api', '').split('?')[0]
    if (adresse === '/interimaires/12') return json(interimaire)
    if (adresse === '/interimaires/12/dossier') {
      return json({ complet: false, donnees_manquantes: [], documents_manquants: ['attestation_secu'], documents_expires: [] })
    }
    return json([])
  })
}

function Page({ dansCarte = false }: { dansCarte?: boolean }) {
  const nom = (
    <a href="/interimaires/12" data-personne="interimaire:12">
      Nadia Benali
    </a>
  )
  return (
    <main id="zone">
      {dansCarte ? <div data-apercu="interimaire:12">{nom}</div> : nom}
      <FicheFlottante zone={() => document.getElementById('zone')} />
    </main>
  )
}

describe('FicheFlottante', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.stubGlobal('fetch', vi.fn())
    simulerApi()
    viderCacheApercu()
    document.documentElement.removeAttribute('data-apercu')
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  async function survoler() {
    const lien = screen.getByRole('link', { name: 'Nadia Benali' })
    fireEvent.pointerOver(lien, { pointerType: 'mouse' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400)
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50)
    })
    return lien
  }

  it('affiche l\'essentiel sur la personne, sans cliquer', async () => {
    render(<Page />)
    await survoler()
    expect(screen.getByText('Nadia Benali', { selector: 'b' })).toBeTruthy()
    expect(screen.getByText('0600000000')).toBeTruthy()
    expect(screen.getByText('Pièce manquante : Attestation de sécurité sociale')).toBeTruthy()
  })

  it('n\'affiche jamais les données sensibles, même masquées', async () => {
    render(<Page />)
    await survoler()
    expect(screen.queryByText(/FR76/)).toBeNull()
    expect(screen.queryByText(/sécurité sociale\b.*••/)).toBeNull()
  })

  it('se referme quand le pointeur quitte le nom', async () => {
    render(<Page />)
    const lien = await survoler()
    expect(screen.getByText('0600000000')).toBeTruthy()
    fireEvent.pointerOut(lien, { relatedTarget: document.body })
    expect(screen.queryByText('0600000000')).toBeNull()
  })

  it('ne double pas l\'aperçu agrandi d\'une carte de liste', async () => {
    render(<Page dansCarte />)
    await survoler()
    expect(screen.queryByText('0600000000')).toBeNull()
  })

  it('respecte le réglage « Aperçu au survol » désactivé', async () => {
    document.documentElement.setAttribute('data-apercu', 'non')
    render(<Page />)
    await survoler()
    expect(screen.queryByText('0600000000')).toBeNull()
  })
})
