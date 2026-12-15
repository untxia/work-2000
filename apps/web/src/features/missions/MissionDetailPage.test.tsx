import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Affectation, Mission } from '../../api/types'
import { MissionDetailPage } from './MissionDetailPage'

const mission: Mission = {
  id_mission: 1, id_entreprise: 1, entreprise_nom: 'Boucherie Lafont', entreprise_secteur: 'Boucherie', metier: 'Boucher', localisation: 'Pau',
  date_debut: '2026-11-02T08:00:00', date_fin: '2026-11-06T17:00:00', nombre_postes: 2, statut: 'ajoutee', origine: 'agence', precisions: null,
}

const affectation = (surcharge: Partial<Affectation> = {}): Affectation => ({
  id_affectation: 5, id_mission: 1, id_interimaire: 9, interimaire_nom: 'Marc Lacaze', mission_metier: 'Boucher',
  mission_debut: mission.date_debut, mission_fin: mission.date_fin, entreprise_nom: 'Boucherie Lafont',
  debut: mission.date_debut, fin: mission.date_fin, statut: 'valide', origine: 'manuel', valide_le: '2026-10-12T10:00:00',
  motif: null, motif_absence: null, pause_minutes: 0, note: null, alertes: [],
  reponse_interimaire: 'en_attente', reponse_motif: null, ...surcharge,
})

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))

const appels = () => vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)

function simulerApi(reponses: Record<string, unknown> = {}) {
  vi.mocked(fetch).mockImplementation((url, init) => {
    const cle = `${init?.method ?? 'GET'} ${String(url).replace('/api', '')}`
    if (cle in reponses) return json(reponses[cle], cle.startsWith('POST') ? 201 : 200)
    if (cle === 'GET /missions/1') return json(mission)
    if (cle === 'GET /missions/1/affectations') return json([affectation()])
    if (cle === 'GET /missions/1/interimaires-disponibles') return json([])
    return json({}, 404)
  })
}

function afficher() {
  render(
    <MemoryRouter initialEntries={['/missions/1']}>
      <Routes>
        <Route path="/missions/:id" element={<MissionDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('MissionDetailPage — annonce et absence', () => {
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

  it('prépare l\'annonce sans rien envoyer et renvoie vers Messages', async () => {
    simulerApi({ 'POST /missions/1/annonce': { ids_messages: [1, 2, 3], nombre: 3 } })
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Préparer l\'annonce' }))
    expect(await screen.findByText(/3 annonces préparées : à valider dans Messages avant envoi/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voir les messages' }).getAttribute('href')).toBe('/messages')
    expect(appels()).toContain('POST /api/missions/1/annonce')
    expect(appels().some((a) => a.includes('/valider'))).toBe(false)
  })

  it('signale une absence et affiche le remplaçant proposé', async () => {
    simulerApi({
      'POST /affectations/5/signaler-absence': {
        absente: affectation({ statut: 'annule', motif_absence: 'Malade' }),
        remplacement: affectation({ id_affectation: 6, id_interimaire: 10, interimaire_nom: 'Léa Roux', statut: 'propose', origine: 'agent' }),
      },
    })
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Absence' }))
    fireEvent.change(await screen.findByLabelText('Motif (facultatif)'), { target: { value: 'Malade' } })
    fireEvent.click(screen.getByRole('button', { name: 'Signaler l\'absence' }))

    expect(await screen.findByText(/Remplaçant proposé : Léa Roux/)).toBeTruthy()
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
    expect(JSON.parse(String(options?.body))).toEqual({ motif: 'Malade', remplacer: true })
  })

  it('dit quand aucun remplaçant n\'est disponible', async () => {
    simulerApi({
      'POST /affectations/5/signaler-absence': { absente: affectation({ statut: 'annule' }), remplacement: null },
    })
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Absence' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Signaler l\'absence' }))
    expect(await screen.findByText(/Aucun remplaçant proposé/)).toBeTruthy()
  })

  it('enregistre les nouvelles dates et le nombre de postes', async () => {
    simulerApi({ 'PATCH /missions/1': { ...mission, nombre_postes: 3 } })
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Modifier' }))
    fireEvent.change(await screen.findByLabelText('Nombre de postes'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Début *'), { target: { value: '2026-11-09T08:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    await vi.waitFor(() => expect(appels()).toContain('PATCH /api/missions/1'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'PATCH')!
    expect(JSON.parse(String(options?.body))).toMatchObject({
      date_debut: '2026-11-09T08:00:00', nombre_postes: 3, metier: 'Boucher',
    })
  })

  it('affiche la raison du refus du planning', async () => {
    simulerApi()
    vi.mocked(fetch).mockImplementation((url, init) => {
      const cle = `${init?.method ?? 'GET'} ${String(url).replace('/api', '')}`
      if (cle === 'PATCH /missions/1') {
        return json({ detail: 'Marc Lacaze est déjà pris du 09/11/2026 au 13/11/2026 sur les nouvelles dates' }, 409)
      }
      if (cle === 'GET /missions/1') return json(mission)
      if (cle === 'GET /missions/1/affectations') return json([affectation()])
      return json([])
    })
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Modifier' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText(/déjà pris du 09\/11\/2026/)).toBeTruthy()
  })
})
