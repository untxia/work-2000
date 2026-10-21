import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Calendrier } from '../../api/types'
import type { Profil } from '../../api/auth'
import { ProfilProvider } from '../../session/Session'
import { PlanningPage } from './PlanningPage'

const recruteur: Profil = { email: 'r@r.fr', nom: 'Recruteur', role: 'recruteur', via: 'jeton' }

const calendrier: Calendrier = {
  du: '2026-11-02T00:00:00',
  au: '2026-11-09T00:00:00',
  creneaux: [
    {
      id_affectation: 1, id_mission: 7, id_interimaire: 10, interimaire_nom: 'Nadia Benali', id_entreprise: 1, entreprise: 'Boucherie Lafont', secteur: 'Boucherie',
      metier: 'Boucher', localisation: 'Pau', debut: '2026-11-03T08:00:00', fin: '2026-11-04T17:00:00',
      statut: 'valide', origine: 'agent',
    },
    {
      id_affectation: 2, id_mission: 8, id_interimaire: 11, interimaire_nom: 'Hugo Perret', id_entreprise: 2, entreprise: 'Garage Moulin', secteur: 'Automobile',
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

// Les personnes de l'agence : deux intérimaires (dont un sans aucun créneau cette semaine) et deux candidats.
const interimaires = [
  { id_interimaire: 10, prenom: 'Nadia', nom: 'Benali', localisation: 'Pau' },
  { id_interimaire: 11, prenom: 'Hugo', nom: 'Perret', localisation: 'Tarbes' },
  { id_interimaire: 12, prenom: 'Léa', nom: 'Roux', localisation: 'Pau' },
]
const candidats = [
  { id_candidat: 1, prenom: 'Jean', nom: 'Dupont', metier: 'Boucher', statut_disponibilite: 'immédiat' },
  { id_candidat: 2, prenom: 'Paul', nom: 'Girard', metier: null, statut_disponibilite: 'indisponible' },
]

// Missions de l'agence : celle de Nadia (validée) et une mission chez Café des Arts sans personne dessus.
const missions = [
  { id_mission: 7, id_entreprise: 1, entreprise_nom: 'Boucherie Lafont', entreprise_secteur: 'Boucherie', metier: 'Boucher', date_debut: '2026-11-03T08:00:00', date_fin: '2026-11-04T17:00:00', statut: 'en_cours' },
  { id_mission: 9, id_entreprise: 3, entreprise_nom: 'Café des Arts', entreprise_secteur: 'Restauration', metier: 'Serveur', date_debut: '2026-11-04T10:00:00', date_fin: '2026-11-06T22:00:00', statut: 'ajoutee' },
]

/** Simule l'API selon l'adresse : calendrier, intérimaires, candidats ou missions. */
function simulerApi(donnees: unknown = calendrier) {
  vi.mocked(fetch).mockImplementation((url) => {
    const adresse = String(url)
    const corps = adresse.includes('/interimaires/')
      ? interimaires
      : adresse.includes('/candidats/')
        ? candidats
        : adresse.includes('/missions/')
          ? missions
          : donnees
    return Promise.resolve(new Response(JSON.stringify(corps), { status: 200 }))
  })
}

function afficher() {
  render(
    <ProfilProvider value={recruteur}>
      <MemoryRouter>
        <PlanningPage />
      </MemoryRouter>
    </ProfilProvider>,
  )
}

const dansLeTableau = () => within(document.querySelector('table.planning-semaine') as HTMLElement)

describe('PlanningPage', () => {
  beforeEach(() => {
    // Mercredi 4 novembre 2026 : la semaine affichée est celle du lundi 2.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 4, 10, 0))
    vi.stubGlobal('fetch', vi.fn())
    simulerApi()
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
    localStorage.clear()
    simulerApi({ ...calendrier, creneaux: [], indisponibilites: [] })
    afficher()
    // en grille de semaine, les personnes restent listées même sans créneau
    // dans la grille et dans la ligne « non assignés » (elle n'a aucune mission)
    expect(await screen.findAllByRole('link', { name: 'Léa Roux' })).toHaveLength(2)
    expect(dansLeTableau().queryByText('Boucherie Lafont')).toBeNull()
  })

  it('donne une couleur par thème de société et la rappelle dans une légende', async () => {
    localStorage.clear()
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })
    const legende = screen.getByLabelText('Légende des couleurs')
    // un thème par pastille (le secteur), pas une par société
    expect(within(legende).getByText('Boucherie et alimentaire')).toBeTruthy()
    expect(within(legende).getByText('Automobile')).toBeTruthy()
    expect(within(legende).queryByText('Boucherie Lafont')).toBeNull()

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

  it('affiche « Semaine N », les jours et toutes les personnes dans deux menus déroulants', async () => {
    localStorage.clear()
    afficher()
    expect(await screen.findByRole('heading', { name: 'Semaine 45' })).toBeTruthy()
    // 2 novembre 2026 = lundi de la semaine 45
    expect(screen.getByText(/du 2 novembre au 8 novembre 2026/)).toBeTruthy()

    // intérimaires (dont Léa Roux, sans créneau) et candidats, chacun dans son groupe
    // dans la grille et dans la ligne « non assignés » (elle n'a aucune mission)
    expect(await screen.findAllByRole('link', { name: 'Léa Roux' })).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Jean Dupont' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Intérimaires\s*3/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Candidats\s*2/ })).toBeTruthy()
  })

  it('montre la société où chaque personne travaille, dans la case du jour', async () => {
    localStorage.clear()
    afficher()
    const ligne = (await screen.findByRole('link', { name: 'Nadia Benali' })).closest('tr')!
    expect(within(ligne).getAllByText('Boucherie Lafont').length).toBeGreaterThan(0)
    expect(within(ligne).getAllByRole('link', { name: 'Boucher' }).length).toBeGreaterThan(0)
  })

  it('replie et déplie un groupe', async () => {
    localStorage.clear()
    afficher()
    await screen.findByRole('link', { name: 'Jean Dupont' })
    const bouton = screen.getByRole('button', { name: /Candidats/ })
    expect(bouton.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(bouton)
    expect(bouton.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('link', { name: 'Jean Dupont' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Nadia Benali' })).toBeTruthy() // l'autre groupe reste ouvert
  })

  it('recherche par nom, ou par société', async () => {
    localStorage.clear()
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })

    fireEvent.change(screen.getByLabelText('Rechercher'), { target: { value: 'perret' } })
    await vi.waitFor(() => expect(dansLeTableau().queryByRole('link', { name: 'Nadia Benali' })).toBeNull())
    expect(dansLeTableau().getByRole('link', { name: 'Hugo Perret' })).toBeTruthy()

    // une société : les personnes qui y travaillent cette semaine (sans tenir compte des accents ni de la casse)
    fireEvent.change(screen.getByLabelText('Rechercher'), { target: { value: 'GARAGE' } })
    await vi.waitFor(() => expect(dansLeTableau().getByRole('link', { name: 'Hugo Perret' })).toBeTruthy())
    expect(dansLeTableau().queryByRole('link', { name: 'Nadia Benali' })).toBeNull()
    expect(dansLeTableau().queryByRole('link', { name: 'Jean Dupont' })).toBeNull()
  })

  it('cherche seulement dans les intérimaires, les candidats ou les sociétés', async () => {
    localStorage.clear()
    afficher()
    await screen.findByRole('link', { name: 'Nadia Benali' })
    const chercher = (texte: string) => fireEvent.change(screen.getByLabelText('Rechercher'), { target: { value: texte } })

    // un candidat n'apparaît plus quand on ne cherche que dans les intérimaires
    fireEvent.change(screen.getByLabelText('Chercher dans'), { target: { value: 'interimaires' } })
    chercher('dupont')
    await vi.waitFor(() => expect(dansLeTableau().queryByRole('link', { name: 'Jean Dupont' })).toBeNull())
    expect(dansLeTableau().queryByText('Candidats')).toBeNull()

    // et seul le candidat apparaît dans « Candidats »
    fireEvent.change(screen.getByLabelText('Chercher dans'), { target: { value: 'candidats' } })
    await vi.waitFor(() => expect(dansLeTableau().getByRole('link', { name: 'Jean Dupont' })).toBeTruthy())
    expect(dansLeTableau().queryByText('Intérimaires')).toBeNull()

    // une société : ses intérimaires seulement, jamais un nom de personne
    fireEvent.change(screen.getByLabelText('Chercher dans'), { target: { value: 'societes' } })
    chercher('garage')
    await vi.waitFor(() => expect(dansLeTableau().queryByRole('link', { name: 'Nadia Benali' })).toBeNull())
    expect(dansLeTableau().getByRole('link', { name: 'Hugo Perret' })).toBeTruthy()
    chercher('perret')
    await vi.waitFor(() => expect(dansLeTableau().queryByRole('link', { name: 'Hugo Perret' })).toBeNull())
  })

  it('affiche au-dessus du planning les intérimaires et les sociétés non assignés', async () => {
    localStorage.clear()
    afficher()
    const ligne = await screen.findByRole('region', { name: 'Non assignés' })
    const dedans = within(ligne)

    // Léa n'a aucune mission, Hugo n'a qu'une proposition : ni l'un ni l'autre n'est assigné ; Nadia l'est
    expect(await dedans.findByRole('link', { name: 'Léa Roux' })).toBeTruthy()
    expect(dedans.getByRole('link', { name: 'Hugo Perret' })).toBeTruthy()
    expect(dedans.getAllByText(/proposé/).length).toBeGreaterThan(0)
    expect(dedans.queryByRole('link', { name: 'Nadia Benali' })).toBeNull()

    // une mission ouverte sans intérimaire validé : la société est non assignée ; celle de Nadia ne l'est pas
    expect(dedans.getByRole('link', { name: 'Café des Arts' })).toBeTruthy()
    expect(dedans.queryByRole('link', { name: 'Boucherie Lafont' })).toBeNull()
  })

  describe('assigner avec le « + »', () => {
    beforeEach(() => {
      HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '')
      }
    })

    /** Comme simulerApi, mais une proposition (POST) répond par une affectation. */
    function simulerApiAvecProposition() {
      vi.mocked(fetch).mockImplementation((url, init) => {
        const adresse = String(url)
        if (init?.method === 'POST') {
          return Promise.resolve(new Response(JSON.stringify({ id_affectation: 99, alertes: [] }), { status: 201 }))
        }
        const corps = adresse.includes('/interimaires/') ? interimaires : adresse.includes('/candidats/') ? candidats : adresse.includes('/missions/') ? missions : calendrier
        return Promise.resolve(new Response(JSON.stringify(corps), { status: 200 }))
      })
    }

    it('met un « + » dans chaque case d\u2019un intérimaire, pas dans celles d\u2019un candidat', async () => {
      localStorage.clear()
      afficher()
      await screen.findAllByRole('link', { name: 'Léa Roux' })
      expect(dansLeTableau().getByRole('button', { name: /Assigner Léa Roux le mercredi 4 novembre/ })).toBeTruthy()
      expect(dansLeTableau().queryByRole('button', { name: /Assigner Jean Dupont/ })).toBeNull()
      // sept jours, une case chacun
      expect(dansLeTableau().getAllByRole('button', { name: /Assigner Léa Roux/ })).toHaveLength(7)
    })

    it('propose l\u2019intérimaire sur une mission ouverte ce jour-là', async () => {
      localStorage.clear()
      simulerApiAvecProposition()
      afficher()
      await screen.findAllByRole('link', { name: 'Léa Roux' })
      fireEvent.click(dansLeTableau().getByRole('button', { name: /Assigner Léa Roux le mercredi 4 novembre/ }))

      // les deux missions ouvertes couvrent le 4 novembre ; on choisit celle de Café des Arts
      const dialogue = await screen.findByRole('dialog', { hidden: true })
      expect(await within(dialogue).findByText('Café des Arts', { exact: false })).toBeTruthy()
      const ligne = within(dialogue).getByText('Serveur').closest('li') as HTMLElement
      fireEvent.click(within(ligne).getByRole('button', { name: 'Proposer' }))

      await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true))
      const [url, options] = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')!
      expect(String(url)).toBe('/api/missions/9/affectations')
      expect(JSON.parse(String(options?.body))).toEqual({ id_interimaire: 12, origine: 'manuel' }) // toute la mission
    })

    it('peut ne proposer que le jour choisi', async () => {
      localStorage.clear()
      simulerApiAvecProposition()
      afficher()
      await screen.findAllByRole('link', { name: 'Léa Roux' })
      fireEvent.click(dansLeTableau().getByRole('button', { name: /Assigner Léa Roux le mercredi 4 novembre/ }))
      const dialogue = await screen.findByRole('dialog', { hidden: true })
      fireEvent.click(await within(dialogue).findByRole('checkbox', { name: /Seulement ce jour/ }))
      const ligne = within(dialogue).getByText('Serveur').closest('li') as HTMLElement
      fireEvent.click(within(ligne).getByRole('button', { name: 'Proposer' }))

      await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true))
      const corps = JSON.parse(String(vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'POST')![1]?.body))
      expect(corps.debut).toBe('2026-11-04T10:00:00') // le début de la mission ce jour-là
      expect(corps.fin).toBe('2026-11-05T00:00:00') // la fin du jour
    })

    it('ne propose pas une mission où la personne a déjà un créneau, et le dit quand il n\u2019y en a plus', async () => {
      localStorage.clear()
      afficher()
      await screen.findAllByRole('link', { name: 'Léa Roux' })
      // Nadia est déjà sur la mission 7 : seule la mission 9 reste proposable
      fireEvent.click(dansLeTableau().getByRole('button', { name: /Assigner Nadia Benali le mercredi 4 novembre/ }))
      const dialogue = await screen.findByRole('dialog', { hidden: true })
      expect(await within(dialogue).findByText('Café des Arts', { exact: false })).toBeTruthy()
      expect(within(dialogue).queryByText('Boucher')).toBeNull()
    })

    it('n\u2019offre pas le « + » en lecture seule', async () => {
      localStorage.clear()
      render(
        <ProfilProvider value={{ ...recruteur, role: 'lecteur' }}>
          <MemoryRouter>
            <PlanningPage />
          </MemoryRouter>
        </ProfilProvider>,
      )
      await screen.findAllByRole('link', { name: 'Léa Roux' })
      expect(screen.queryByRole('button', { name: /Assigner/ })).toBeNull()
    })
  })
})
