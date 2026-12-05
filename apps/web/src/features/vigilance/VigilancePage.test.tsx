import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Constat, Vigilance } from '../../api/agent'
import { ProfilProvider } from '../../session/Session'
import { VigilancePage } from './VigilancePage'

const constat = (surcharge: Partial<Constat>): Constat => ({
  cle: 'dpae_bloquee:interimaire:9:3', type: 'dpae_bloquee', categorie: 'contrats', libelle: 'DPAE bloquée',
  titre: 'Ana Diaz', detail: 'DPAE pour Cariste chez Logis SA', action: 'Obtenir le numéro de sécurité sociale',
  cible: 'interimaire', id_cible: 9, score: 85, important: true, urgence: 'urgent', masquable: true, ...surcharge,
})

const veille: Vigilance = {
  constats: [
    constat({}),
    constat({
      cle: 'rgpd_a_prevenir:candidat:4:', type: 'rgpd_a_prevenir', categorie: 'rgpd', libelle: 'À prévenir avant suppression',
      titre: 'Paul Martin', detail: 'Dernier contact le 01/09/2024', action: 'Envoyer la prévenance', cible: 'candidat',
      id_cible: 4, score: 45, important: false, urgence: 'a_prevoir',
    }),
  ],
  par_categorie: { dossiers: 0, contrats: 1, rgpd: 1, planning: 0 },
  categories: { dossiers: 'Dossiers', contrats: 'Contrats et formalités', rgpd: 'RGPD', planning: 'Planning' },
  importants: 1,
}

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(statut === 204 ? null : JSON.stringify(corps), { status: statut }))

describe('VigilancePage', () => {
  beforeEach(() =>
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => (init?.method === 'POST' ? json(null, 204) : json(veille)))),
  )
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  const afficher = () =>
    render(
      <MemoryRouter>
        <ProfilProvider value={{ email: 'a@x.fr', nom: 'Admin', role: 'admin', via: 'jeton' }}>
          <VigilancePage />
        </ProfilProvider>
      </MemoryRouter>,
    )

  it('liste les points du plus urgent au moins urgent, avec la proposition de l’agent et le lien vers la fiche', async () => {
    afficher()
    expect(await screen.findByText('⚠ Urgent')).toBeTruthy()
    expect(screen.getByText('○ À prévoir')).toBeTruthy()
    expect(screen.getByText(/Proposition de l'agent : Obtenir le numéro de sécurité sociale/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ana Diaz' }).getAttribute('href')).toBe('/interimaires/9')
    expect(screen.getByRole('link', { name: 'Paul Martin' }).getAttribute('href')).toBe('/candidats/4')
  })

  it('filtre par catégorie', async () => {
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'RGPD (1)' }))
    expect(screen.queryByText('Ana Diaz')).toBeNull()
    expect(screen.getByText('Paul Martin')).toBeTruthy()
  })

  it('envoie « pas pertinent » à l’agent pour qu’il apprenne', async () => {
    afficher()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Pas pertinent' }))[0])
    await vi.waitFor(() => {
      const appel = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')
      expect(appel).toBeTruthy()
      expect(String(appel![0])).toContain('/agent/vigilance/avis')
      expect(JSON.parse(String(appel![1]?.body))).toEqual({ cle: 'dpae_bloquee:interimaire:9:3', type: 'dpae_bloquee', avis: 'inutile' })
    })
    expect(await screen.findByText(/Masqué 30 jours/)).toBeTruthy()
  })

  it('dit pourquoi le récapitulatif par mail n’est pas parti', async () => {
    vi.mocked(fetch).mockImplementation((url, init) =>
      init?.method === 'POST' && String(url).endsWith('/recapitulatif')
        ? json({ points: 2, destinataires: ['a@x.fr'], envoye: false, raison: 'Envoi impossible : aucun fournisseur' })
        : json(veille),
    )
    afficher()
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer les urgences par mail' }))
    expect(await screen.findByText('Envoi impossible : aucun fournisseur')).toBeTruthy()
  })

  it('ne propose pas « pas pertinent » pour une obligation légale', async () => {
    const legale = { ...veille, constats: [constat({ masquable: false })] }
    vi.mocked(fetch).mockImplementation(() => json(legale))
    afficher()
    expect(await screen.findByText(/Obligation légale/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Pas pertinent' })).toBeNull()
  })
})
