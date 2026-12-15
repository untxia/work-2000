import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MonCreneau, MonProfil } from '../../api/moi'
import { ContexteEspace } from './EspaceContexte'
import { MesPiecesPage } from './MesPiecesPage'
import { MonPlanningPage } from './MonPlanningPage'
import { MonProfilPage } from './MonProfilPage'

const profil = (surcharge: Partial<MonProfil> = {}): MonProfil => ({
  type: 'interimaire', prenom: 'Ana', nom: 'Diaz', email: 'ana@exemple.fr', telephone: null, localisation: null,
  canal_prefere: null, consentement: true, permis_conduire: null, rib_masque: null, numero_secu_masque: null,
  statut_disponibilite: null, a_completer: [], ...surcharge,
})

const json = (corps: unknown, statut = 200) =>
  Promise.resolve(new Response(statut === 204 ? null : JSON.stringify(corps), { status: statut }))

const appels = () => vi.mocked(fetch).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)

beforeEach(() => {
  // jsdom ne connaît pas <dialog>.showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
})

function afficher(page: React.ReactNode, p: MonProfil = profil()) {
  return render(
    <MemoryRouter>
      <ContexteEspace.Provider value={{ profil: p, recharger: vi.fn() }}>{page}</ContexteEspace.Provider>
    </MemoryRouter>,
  )
}

/** Un créneau aujourd'hui, de 23h à 23h59 : toujours « à venir » et dans la semaine affichée. */
const creneau = (surcharge: Partial<MonCreneau> = {}): MonCreneau => {
  const jour = new Date()
  const iso = (h: number, m: number) => {
    const d = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), h, m)
    const p = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(h)}:${p(m)}:00`
  }
  return {
    id_affectation: 5, id_mission: 2, metier: 'Cariste', entreprise: 'Logis SA', localisation: 'Lyon', adresse: null, itineraire: 'https://maps.example/x',
    debut: iso(23, 0), fin: iso(23, 59), pause_minutes: 0, note: null, statut: 'propose', reponse: 'en_attente',
    reponse_motif: null, ...surcharge,
  }
}

describe('MonPlanningPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('confirme sa présence sur un créneau : « Je suis là »', async () => {
    vi.mocked(fetch).mockImplementation((url, init) =>
      init?.method === 'POST'
        ? json(creneau({ reponse: 'accepte' }))
        : String(url).includes('/moi/planning')
          ? json({ du: '', au: '', creneaux: [creneau()], absences: [] })
          : json({}),
    )
    afficher(<MonPlanningPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Je suis là' }))
    await vi.waitFor(() => expect(appels()).toContain('POST /api/moi/creneaux/5/reponse'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
    expect(JSON.parse(String(options?.body))).toMatchObject({ reponse: 'accepte' })
  })

  it('prévient l\'agence avec un motif quand on ne peut pas venir', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) =>
      init?.method === 'POST'
        ? json(creneau({ reponse: 'refuse' }))
        : json({ du: '', au: '', creneaux: [creneau({ statut: 'valide' })], absences: [] }),
    )
    afficher(<MonPlanningPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Je ne peux pas' }))
    expect(screen.getByText(/n'est pas annulée automatiquement/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText(/Pourquoi/), { target: { value: 'Malade' } })
    fireEvent.click(screen.getByRole('button', { name: "Prévenir l'agence" }))
    await vi.waitFor(() => expect(appels()).toContain('POST /api/moi/creneaux/5/reponse'))
    const [, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
    expect(JSON.parse(String(options?.body))).toEqual({ reponse: 'refuse', motif: 'Malade' })
  })

  it('signale les éléments manquants du dossier avec un lien vers les pièces', async () => {
    vi.mocked(fetch).mockImplementation(() => json({ du: '', au: '', creneaux: [], absences: [] }))
    afficher(<MonPlanningPage />, profil({ a_completer: [{ code: 'rib', libelle: 'RIB', etat: 'manquant' }] }))
    expect(await screen.findByText(/Il manque 1 élément à votre dossier/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Le compléter' }).getAttribute('href')).toBe('/mon-espace/pieces')
  })
})

describe('MesPiecesPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  const documents = {
    requis: [
      { type_document: 'piece_identite', libelle: "pièce d'identité", etat: 'refuse', id_document: 3 },
      { type_document: 'carte_vitale', libelle: 'carte vitale', etat: 'verifie', id_document: 4 },
    ],
    documents: [
      {
        id_document: 3, type_document: 'piece_identite', nom_fichier: 'cni.pdf', taille: 2048,
        date_reception: '2026-10-01T10:00:00', date_expiration: null, verification: 'refuse', commentaire: 'Photo floue',
      },
    ],
  }

  it('montre l\'état de chaque pièce, en toutes lettres, avec la raison d\'un refus', async () => {
    vi.mocked(fetch).mockImplementation(() => json(documents))
    afficher(<MesPiecesPage />)
    expect(await screen.findByText(/Refusée : à redéposer/)).toBeTruthy()
    expect(screen.getByText(/Raison : Photo floue/)).toBeTruthy()
    expect(screen.getByText(/Validée/)).toBeTruthy()
    // une pièce validée ne se redépose pas
    expect(screen.getAllByRole('button', { name: 'Redéposer' })).toHaveLength(1)
  })

  it('refuse d\'avance un fichier d\'un mauvais format, sans appeler l\'API', async () => {
    vi.mocked(fetch).mockImplementation(() => json(documents))
    afficher(<MesPiecesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Redéposer' }))
    const champ = screen.getByLabelText(/Fichier/)
    fireEvent.change(champ, { target: { files: [new File(['x'], 'page.html', { type: 'text/html' })] } })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
    expect(await screen.findByText(/Format refusé/)).toBeTruthy()
    expect(appels().some((a) => a.startsWith('POST'))).toBe(false)
  })

  it('n\'affiche jamais le RIB en clair : seulement sa version masquée', async () => {
    vi.mocked(fetch).mockImplementation(() => json(documents))
    afficher(<MesPiecesPage />, profil({ rib_masque: 'FR76 •••• 1234' }))
    expect(await screen.findByText('FR76 •••• 1234')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Modifier' }).length).toBeGreaterThan(0)
  })
})


describe('MonProfilPage : quitter l’agence', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('demande confirmation, puis efface et ferme le compte', async () => {
    vi.mocked(fetch).mockImplementation(() => json(null, 204))
    afficher(<MonProfilPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Me désinscrire…' }))
    expect(screen.getByText(/Cette action est définitive/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Me désinscrire définitivement' }))
    await vi.waitFor(() =>
      expect(vi.mocked(fetch).mock.calls.some(([u, i]) => String(u).endsWith('/moi/desinscription') && i?.method === 'POST')).toBe(true),
    )
  })

  it('explique le refus quand une mission est en cours', async () => {
    vi.mocked(fetch).mockImplementation(() =>
      json({ detail: 'Vous avez une mission validée en cours ou à venir : contactez votre agence pour vous désinscrire' }, 409),
    )
    afficher(<MonProfilPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Me désinscrire…' }))
    fireEvent.click(screen.getByRole('button', { name: 'Me désinscrire définitivement' }))
    expect(await screen.findByText(/contactez votre agence pour vous désinscrire/)).toBeTruthy()
  })
})
