import { useRef } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { effacerJeton } from '../api/client'
import { listerMessages } from '../api/messages'
import { listerAffectations } from '../api/missions'
import { listerObligations } from '../api/obligations'
import { useAsync } from '../hooks/useAsync'
import { useEtiquettesTableaux } from '../hooks/useEtiquettesTableaux'
import { useInclinaison } from '../hooks/useInclinaison'
import { useProfil } from '../session/Session'
import { ApercuSurvol } from './ApercuSurvol'
import { FicheFlottante } from './FicheFlottante'
import { Marque } from './Marque'
import { MotifEntete } from './MotifEntete'

type Compteur = 'propositions' | 'messages' | 'echeances'

/** Icônes du menu : tracés simples sur une grille de 24, dessinés au trait (décoratifs : le libellé suit). */
const ICONES: Record<string, string> = {
  '/planning': 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  '/a-valider': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8 12l3 3 5-6',
  '/messages': 'M4 5h16v11H9l-5 4z',
  '/echeances': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
  '/missions': 'M3 8h18v11H3z M9 8V5h6v3 M3 13h18',
  '/interimaires': 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6 M17 6a3 3 0 0 1 0 6 M21 20c0-2.6-1.5-4.5-3.5-5.4',
  '/candidats': 'M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M3 20c0-3.6 3-6 7-6s7 2.4 7 6 M19 7v6 M16 10h6',
  '/entreprises': 'M4 21V5l8-2v18 M12 9h8v12 M7 9h2 M7 13h2 M7 17h2 M15 13h2 M15 17h2',
  '/perimetres': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 12h.01',
  '/envois': 'M21 3L3 11l7 3 3 7z M10 14l11-11',
  '/conformite': 'M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z M9 12l2 2 4-4',
  '/utilisateurs': 'M15 9a4 4 0 1 0-8 0 4 4 0 0 0 8 0z M13 13l8 8 M17 17l2-2 M21 21l-3-1',
  '/parametres': 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19 12l2-1-1-3-2 .5-1.5-1.5L17 5l-3-1-1 2h-2L10 4 7 5l.5 2L6 8.5 4 8l-1 3 2 1v2l-2 1 1 3 2-.5L7.5 19 7 21l3 1 1-2h2l1 2 3-1-.5-2L18 17.5l2 .5 1-3-2-1z',
}

const ENTREES: { vers: string; libelle: string; compteur?: Compteur; admin?: boolean }[] = [
  { vers: '/planning', libelle: 'Planning' },
  { vers: '/a-valider', libelle: 'À valider', compteur: 'propositions' },
  { vers: '/messages', libelle: 'Messages', compteur: 'messages' },
  { vers: '/echeances', libelle: 'Échéances', compteur: 'echeances' },
  { vers: '/missions', libelle: 'Missions' },
  { vers: '/interimaires', libelle: 'Intérimaires' },
  { vers: '/candidats', libelle: 'Candidats' },
  { vers: '/entreprises', libelle: 'Entreprises' },
  { vers: '/perimetres', libelle: 'Périmètres' },
  { vers: '/envois', libelle: 'Envois' },
  { vers: '/conformite', libelle: 'Conformité' },
  { vers: '/utilisateurs', libelle: 'Utilisateurs', admin: true },
  { vers: '/parametres', libelle: 'Paramètres' },
]

const LIBELLES_ROLE = { admin: 'Administrateur', recruteur: 'Recruteur', lecteur: 'Lecture seule' } as const

const dateDuJour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** Salutation selon l'heure : « Bonjour » jusqu'à 18 h, « Bonsoir » ensuite. */
function salutation(maintenant: Date): string {
  return maintenant.getHours() < 18 ? 'Bonjour' : 'Bonsoir'
}

/** Indicateurs du haut de page : ce qui attend l'utilisateur, un clic pour y aller. */
const INDICATEURS: { compteur: Compteur; vers: string; libelle: string; icone: string }[] = [
  { compteur: 'propositions', vers: '/a-valider', libelle: 'À valider', icone: '/a-valider' },
  { compteur: 'messages', vers: '/messages', libelle: 'Messages', icone: '/messages' },
  { compteur: 'echeances', vers: '/echeances', libelle: 'Échéances', icone: '/echeances' },
]

/** Cadre de l'application : barre du haut, menu et zone de contenu. */
export function Layout() {
  const profil = useProfil()
  const contenu = useRef<HTMLElement>(null)
  useEtiquettesTableaux(() => contenu.current)
  useInclinaison(() => contenu.current)
  const navigate = useNavigate()
  // Les compteurs sont rechargés à chaque changement de page : ils restent justes après une validation.
  const { pathname } = useLocation()
  const propositions = useAsync(() => listerAffectations('propose'), [pathname])
  const messages = useAsync(() => listerMessages('a_valider'), [pathname])
  const echeances = useAsync(() => listerObligations('a_faire'), [pathname])
  const nombres: Record<Compteur, number> = {
    propositions: propositions.data?.length ?? 0,
    messages: messages.data?.length ?? 0,
    echeances: echeances.data?.length ?? 0,
  }

  function deconnecter() {
    effacerJeton()
    navigate('/connexion', { replace: true })
  }

  return (
    <div className="shell">
      <header className="topbar">
        <MotifEntete />
        <Marque grande />
        <div className="accueil">
          <span className="salut">
            {salutation(new Date())}
            {profil.via === 'jeton' ? ` ${profil.nom.split(' ')[0]}` : ''}
          </span>
          <span className="date">{dateDuJour.format(new Date())}</span>
        </div>
        <ul className="indicateurs" aria-label="À traiter">
          {INDICATEURS.map((i) => (
            <li key={i.compteur}>
              <NavLink to={i.vers} viewTransition className={nombres[i.compteur] > 0 ? 'indicateur actif' : 'indicateur'}>
                <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
                  <path d={ICONES[i.icone]} />
                </svg>
                <span className="indicateur-nombre">{nombres[i.compteur]}</span>
                <span className="indicateur-libelle">{i.libelle}</span>
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="utilisateur">
          <NavLink to="/parametres" className="reglages" aria-label="Paramètres" title="Paramètres" viewTransition>
            <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
              <path d={ICONES['/parametres']} />
            </svg>
          </NavLink>
          <span>
            {profil.nom} <span className="muted small">· {LIBELLES_ROLE[profil.role]}</span>
          </span>
          {profil.via === 'jeton' && (
            <button type="button" className="btn secondaire petit" onClick={deconnecter}>
              Se déconnecter
            </button>
          )}
        </div>
      </header>
      <nav className="menu" aria-label="Navigation principale">
        {ENTREES.filter((e) => !e.admin || profil.role === 'admin').map((e) => {
          const nombre = e.compteur ? nombres[e.compteur] : 0
          return (
            <NavLink key={e.vers} to={e.vers} viewTransition>
              <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
                <path d={ICONES[e.vers]} />
              </svg>
              {e.libelle}
              {nombre > 0 && (
                <span className="compteur" aria-label={`${nombre} en attente`}>
                  {nombre}
                </span>
              )}
            </NavLink>
          )
        })}
      </nav>
      <main className="contenu" ref={contenu}>
        <Outlet />
      </main>
      <ApercuSurvol zone={() => contenu.current} />
      <FicheFlottante zone={() => contenu.current} />
    </div>
  )
}
