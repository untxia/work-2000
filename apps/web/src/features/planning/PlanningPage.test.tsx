import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Calendrier } from '../../api/types'
import { PlanningPage } from './PlanningPage'

const calendrier: Calendrier = {
  du: '2026-11-02T00:00:00',
  au: '2026-11-09T00:00:00',
  creneaux: [
    {
      id_affectation: 1, id_mission: 7, id_interimaire: 10, interimaire_nom: 'Nadia Benali', id_entreprise: 1, entreprise: 'Boucherie Lafont',
      metier: 'Boucher', localisation: 'Pau', debut: '2026-11-03T08:00:00', fin: '2026-11-04T17:00:00',
      statut: 'valide', origine: 'agent',
    },
    {
      id_affectation: 2, id_mission: 8, id_interimaire: 11, interimaire_nom: 'Hugo Perret', id_entreprise: 2, entreprise: 'Garage Moulin',
      metier: 'Mécanicien', localisation: 'Tarbes', debut: '2026-11-05T08:00:00', fin: '2026-11-05T17:00:00',
      statut: 'propose', origine: 'manuel',
    },
  ],
  indisponibilites: [
    {
      id_indisponibilite: 3, id_interimaire: 11, interimaire_nom: 'Hugo Perret', debut: '2026-11-02T00:00:00',
      fin: '2026-11-03T00:00:00', motif: 'Congés',
    },
  ],
}

const urls = () => vi.mocked(fetch).mock.calls.map(([u]) => decodeURIComponent(String(u)))

function afficher() {
  render(
    <MemoryRouter>
      <PlanningPage />
    </MemoryRouter>,
  )
}

describe('PlanningPage', () => {
  beforeEach(() => {
    // Mercredi 4 novembre 2026 : la semaine affichée est celle du lundi 2.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 4, 10, 0))
    vi.stubGlobal('fetch', vi.fn())
    vi.mocked(fetch).mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify(calendrier), { status: 200 })),
    )
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('demande la semaine courante, du lundi au lundi suivant', async () => {
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })
    expect(urls()[0]).toContain('du=2026-11-02T00:00:00')
    expect(urls()[0]).toContain('au=2026-11-09T00:00:00')
  })

  it('affiche chaque personne avec ses créneaux, leur statut et ses indisponibilités', async () => {
    afficher()
    const ligneNadia = (await screen.findByRole('link', { name: 'Nadia Benali' })).closest('tr')!
    expect(within(ligneNadia).getAllByRole('link', { name: 'Boucher' })).toHaveLength(2) // mardi et mercredi
    expect(within(ligneNadia).getAllByText('Validée').length).toBeGreaterThan(0)

    const ligneHugo = screen.getByRole('link', { name: 'Hugo Perret' }).closest('tr')!
    expect(within(ligneHugo).getByText(/Indisponible/)).toBeTruthy()
    expect(within(ligneHugo).getByText(/Congés/)).toBeTruthy()
    expect(within(ligneHugo).getByRole('link', { name: 'Mécanicien' }).getAttribute('href')).toBe('/missions/8')
  })

  it('change de semaine', async () => {
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })
    fireEvent.click(screen.getByRole('button', { name: /Semaine suivante/ }))
    await vi.waitFor(() => expect(urls().some((u) => u.includes('du=2026-11-09T00:00:00'))).toBe(true))
    fireEvent.click(screen.getByRole('button', { name: /Semaine précédente/ }))
    fireEvent.click(screen.getByRole('button', { name: /Semaine précédente/ }))
    await vi.waitFor(() => expect(urls().some((u) => u.includes('du=2026-10-26T00:00:00'))).toBe(true))
  })

  it('revient à la grille avec un message quand la 3D est indisponible', async () => {
    localStorage.clear()
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })
    fireEvent.click(screen.getByRole('button', { name: '3D' }))
    // jsdom n'a pas de WebGL : la vue 3D signale son indisponibilité et la grille reste affichée
    expect(await screen.findByText(/La vue 3D n'est pas disponible/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Nadia Benali' })).toBeTruthy()
    expect(localStorage.getItem('work2000.planning.vue')).toBe('3d')
    fireEvent.click(screen.getByRole('button', { name: 'Grille' }))
    expect(screen.queryByText(/La vue 3D n'est pas disponible/)).toBeNull()
  })

  it('passe au mois : demande le mois entier et l’affiche en calendrier', async () => {
    localStorage.clear()
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })
    fireEvent.click(screen.getByRole('button', { name: 'Mois' }))

    await vi.waitFor(() => expect(urls().some((u) => u.includes('du=2026-11-01T00:00:00'))).toBe(true))
    expect(urls().some((u) => u.includes('au=2026-12-01T00:00:00'))).toBe(true)

    // le 3 novembre : Nadia est validée sur « Boucher » ; la case annonce ses totaux dans son nom accessible
    const case3 = await screen.findByRole('region', { name: /mardi 3 novembre : 1 validé\(s\), 0 proposé\(s\), 0 indisponible\(s\)/ })
    expect(within(case3).getByRole('link', { name: /Nadia/ }).getAttribute('href')).toBe('/missions/7')
    expect(within(case3).getByText('Boucher')).toBeTruthy()
    expect(within(case3).getByText('Boucherie Lafont')).toBeTruthy()
    // le créneau commence le 3 à 8 h et finit le 4 à 17 h : le premier jour on lit « dès 08:00 »
    expect(within(case3).getByText('dès 08:00')).toBeTruthy()
    // les jours du mois suivant, affichés pour compléter la dernière semaine, restent vides
    for (const jour of screen.getAllByRole('region', { name: /décembre/ })) {
      expect(jour.textContent).not.toMatch(/Nadia|Boucher/)
    }
  })

  it('offre la présentation par personne, avec une ligne par intérimaire et le total par jour', async () => {
    localStorage.clear()
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })
    fireEvent.click(screen.getByRole('button', { name: 'Mois' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Par personne' }))

    expect(await screen.findByText('Personnes validées')).toBeTruthy()
    // 30 jours en novembre : la colonne du 30 existe, pas celle du 31
    expect(screen.getAllByRole('columnheader').some((th) => th.textContent?.endsWith('30'))).toBe(true)
    expect(screen.getAllByRole('columnheader').some((th) => th.textContent?.endsWith('31'))).toBe(false)
    const ligne = screen.getByRole('link', { name: 'Nadia Benali' }).closest('tr')!
    expect(within(ligne).getAllByRole('link', { name: /Boucher, Boucherie Lafont : Validée/ })).toHaveLength(2)
    expect(localStorage.getItem('work2000.planning.mois')).toBe('personnes')
  })

  it('navigue entre les mois, précédents compris', async () => {
    localStorage.clear()
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })
    fireEvent.click(screen.getByRole('button', { name: 'Mois' }))
    await vi.waitFor(() => expect(urls().some((u) => u.includes('du=2026-11-01T00:00:00'))).toBe(true))

    fireEvent.click(screen.getByRole('button', { name: /Mois précédent/ }))
    await vi.waitFor(() => expect(urls().some((u) => u.includes('du=2026-10-01T00:00:00'))).toBe(true))

    fireEvent.change(screen.getByLabelText('Aller au mois'), { target: { value: '2026-02' } })
    await vi.waitFor(() => expect(urls().some((u) => u.includes('du=2026-02-01T00:00:00'))).toBe(true))
    expect(urls().some((u) => u.includes('au=2026-03-01T00:00:00'))).toBe(true)
  })

  it('dit quand la semaine est vide', async () => {
    vi.mocked(fetch).mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ ...calendrier, creneaux: [], indisponibilites: [] }), { status: 200 }),
      ),
    )
    afficher()
    expect(await screen.findByText(/Aucun créneau ni indisponibilité sur cette période/)).toBeTruthy()
  })

  it('donne une couleur par entreprise et la rappelle dans une légende', async () => {
    localStorage.clear()
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })
    const legende = screen.getByLabelText('Légende des couleurs')
    expect(within(legende).getByText('Boucherie Lafont')).toBeTruthy()
    expect(within(legende).getByText('Garage Moulin')).toBeTruthy()

    // « Boucher » apparaît sur deux jours : on lit la couleur du premier bloc
    const couleur = (nom: string) =>
      (screen.getAllByRole('link', { name: nom })[0].closest('li') as HTMLElement).style.getPropertyValue('--couleur')
    const lafont = couleur('Boucher')
    const moulin = couleur('Mécanicien')
    expect(lafont).toMatch(/^hsl\(/)
    expect(moulin).toMatch(/^hsl\(/)
    expect(lafont).not.toBe(moulin)
  })

  it('ouvre le détail complet d\u2019un jour au clic sur sa case', async () => {
    localStorage.clear()
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '')
    }
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })
    fireEvent.click(screen.getByRole('button', { name: 'Mois' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Détail du 3' }))

    const fenetre = await screen.findByRole('dialog')
    expect(within(fenetre).getByRole('heading', { name: /Mardi 3 novembre 2026/ })).toBeTruthy()
    expect(within(fenetre).getByText('Validés (1)')).toBeTruthy()
    expect(within(fenetre).getByText(/Boucherie Lafont · dès 08:00 · Validée/)).toBeTruthy()
  })
})
