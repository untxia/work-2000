import { useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { effacerJeton } from '../api/client'
import { listerMessages } from '../api/messages'
import { listerAffectations } from '../api/missions'
import { listerObligations } from '../api/obligations'
import { useAsync } from '../hooks/useAsync'
import { useEtiquettesTableaux } from '../hooks/useEtiquettesTableaux'
import { useInclinaison } from '../hooks/useInclinaison'
import { useProfil } from '../session/Session'
import { choisirRelief, reliefActif } from '../session/relief'
import { choisirTheme, lireTheme, type Theme } from '../session/theme'

type Compteur = 'propositions' | 'messages' | 'echeances'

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
]

const LIBELLES_ROLE = { admin: 'Administrateur', recruteur: 'Recruteur', lecteur: 'Lecture seule' } as const

/** Cadre de l'application : barre du haut, menu et zone de contenu. */
export function Layout() {
  const profil = useProfil()
  const contenu = useRef<HTMLElement>(null)
  useEtiquettesTableaux(() => contenu.current)
  useInclinaison(() => contenu.current)
  const [relief, setRelief] = useState(reliefActif)
  const navigate = useNavigate()
  const [theme, setTheme] = useState<Theme>(lireTheme)
  const changerTheme = (suivant: Theme) => {
    choisirTheme(suivant)
    setTheme(suivant)
  }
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
        <img className="w2k-logo w2k-logo--light" src="/logo.png" alt="Work 2000 — au cœur de l'emploi" />
        <img className="w2k-logo w2k-logo--dark" src="/logo-sombre.png" alt="Work 2000 — au cœur de l'emploi" />
        <div className="utilisateur">
          <label className="sr-only" htmlFor="theme">
            Thème
          </label>
          <select id="theme" className="theme" value={theme} onChange={(e) => changerTheme(e.target.value as Theme)}>
            <option value="systeme">Thème du système</option>
            <option value="clair">Clair</option>
            <option value="sombre">Sombre</option>
          </select>
          <label className="interrupteur">
            <input
              type="checkbox"
              checked={relief}
              onChange={(e) => {
                choisirRelief(e.target.checked)
                setRelief(e.target.checked)
              }}
            />
            Relief
          </label>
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
            <NavLink key={e.vers} to={e.vers}>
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
    </div>
  )
}
