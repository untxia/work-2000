import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { viderCacheApercu } from '../features/apercu/chargeurs'
import { ApercuSurvol } from './ApercuSurvol'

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
      return json({ complet: false, donnees_manquantes: ['rib'], documents_manquants: ['attestation_secu'], documents_expires: [] })
    }
    if (adresse === '/interimaires/12/planning') return json([])
    if (adresse === '/interimaires/12/indisponibilites') return json([])
    return json([])
  })
}

function Page() {
  return (
    <main id="zone">
      <table>
        <tbody>
          <tr data-apercu="interimaire:12" data-vers="/interimaires/12">
            <td>
              <a href="/interimaires/12">Nadia Benali</a>
            </td>
            <td>
              <button type="button">Action</button>
            </td>
            <td>Pau</td>
          </tr>
        </tbody>
      </table>
      <ApercuSurvol zone={() => document.getElementById('zone')} />
    </main>
  )
}

function afficher() {
  render(
    <MemoryRouter initialEntries={['/liste']}>
      <Routes>
        <Route path="/liste" element={<Page />} />
        <Route path="/interimaires/:id" element={<h1>Fiche</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ApercuSurvol', () => {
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
    const ligne = screen.getByText('Pau').closest('tr')!
    fireEvent.pointerOver(ligne.querySelector('td:last-child')!, { pointerType: 'mouse' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    // les réponses simulées de l'API arrivent après le délai : on laisse les promesses se résoudre
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50)
    })
    return ligne
  }

  it('agrandit le détail complet après un court survol, sans clic', async () => {
    afficher()
    await survoler()
    expect(screen.getByText('Données sensibles (masquées)')).toBeTruthy()
    expect(screen.getByText('FR76 •••• 1189')).toBeTruthy()
    expect(screen.getByText('Donnée manquante : RIB')).toBeTruthy()
    expect(screen.getByText('Pièce manquante : Attestation de sécurité sociale')).toBeTruthy()
  })

  it('ne montre rien pour un survol très bref', async () => {
    afficher()
    const ligne = screen.getByText('Pau').closest('tr')!
    fireEvent.pointerOver(ligne, { pointerType: 'mouse' })
    fireEvent.pointerOut(ligne, { relatedTarget: document.body })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600)
    })
    expect(screen.queryByText('Données sensibles (masquées)')).toBeNull()
  })

  it('se referme quand le pointeur quitte la carte', async () => {
    afficher()
    const ligne = await survoler()
    expect(screen.getByText('Données sensibles (masquées)')).toBeTruthy()
    fireEvent.pointerOut(ligne, { relatedTarget: document.body })
    expect(screen.queryByText('Données sensibles (masquées)')).toBeNull()
  })

  it('ne s\'ouvre pas si l\'aperçu est désactivé dans les paramètres', async () => {
    document.documentElement.setAttribute('data-apercu', 'non')
    afficher()
    await survoler()
    expect(screen.queryByText('Données sensibles (masquées)')).toBeNull()
  })

  it('ouvre la fiche au clic sur la carte, mais pas sur un bouton', async () => {
    afficher()
    fireEvent.click(screen.getByRole('button', { name: 'Action' }))
    expect(screen.queryByRole('heading', { name: 'Fiche' })).toBeNull()

    fireEvent.click(screen.getByText('Pau'))
    expect(screen.getByRole('heading', { name: 'Fiche' })).toBeTruthy()
  })

  const panneau = () => document.querySelector('.apercu-panneau') as HTMLElement

  /** jsdom ne mesure rien : on décrit un panneau plus long que l'écran. */
  function rendreLong(el: HTMLElement) {
    Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 2000 })
    Object.defineProperty(el, 'clientHeight', { configurable: true, value: 500 })
    el.scrollBy = vi.fn()
  }

  it('fait défiler l\u2019aperçu à la molette quand la fiche est plus longue que l\u2019écran, sans fermer ni défiler la page', async () => {
    afficher()
    await survoler()
    rendreLong(panneau())

    const molette = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true })
    document.body.dispatchEvent(molette) // le pointeur est sur la carte, hors de l'aperçu
    expect(molette.defaultPrevented).toBe(true) // la page ne défile pas : on ne change pas de personne
    expect(panneau().scrollBy).toHaveBeenCalledWith({ top: 120 })
    expect(screen.getByText('Données sensibles (masquées)')).toBeTruthy()
  })

  it('laisse la page défiler (et ferme l\u2019aperçu) quand la fiche tient dans l\u2019écran', async () => {
    afficher()
    await survoler()
    const molette = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true })
    act(() => {
      document.body.dispatchEvent(molette)
    })
    expect(molette.defaultPrevented).toBe(false)
    expect(screen.queryByText('Données sensibles (masquées)')).toBeNull()
  })

  it('reste ouvert quand le pointeur passe de la carte à l\u2019aperçu, et se ferme en le quittant', async () => {
    afficher()
    const ligne = await survoler()
    fireEvent.pointerOut(ligne, { relatedTarget: panneau() })
    expect(screen.getByText('Données sensibles (masquées)')).toBeTruthy() // on est monté sur l'aperçu

    fireEvent.pointerOut(panneau(), { relatedTarget: document.body })
    expect(screen.queryByText('Données sensibles (masquées)')).toBeNull()
  })

  it('reste ouvert quand le pointeur revient de l\u2019aperçu sur la même carte', async () => {
    afficher()
    const ligne = await survoler()
    fireEvent.pointerOut(panneau(), { relatedTarget: ligne.querySelector('td:last-child') })
    expect(screen.getByText('Données sensibles (masquées)')).toBeTruthy()
  })
})
