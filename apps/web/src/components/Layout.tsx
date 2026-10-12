import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { listerMessages } from '../api/messages'
import { listerAffectations } from '../api/missions'
import { useAsync } from '../hooks/useAsync'

type Compteur = 'propositions' | 'messages'

const ENTREES: { vers: string; libelle: string; compteur?: Compteur }[] = [
  { vers: '/a-valider', libelle: 'À valider', compteur: 'propositions' },
  { vers: '/messages', libelle: 'Messages', compteur: 'messages' },
  { vers: '/missions', libelle: 'Missions' },
  { vers: '/interimaires', libelle: 'Intérimaires' },
  { vers: '/perimetres', libelle: 'Périmètres' },
  { vers: '/envois', libelle: 'Envois' },
  { vers: '/conformite', libelle: 'Conformité' },
]

/** Cadre de l'application : barre du haut, menu et zone de contenu. */
export function Layout() {
  // Les compteurs sont rechargés à chaque changement de page : ils restent justes après une validation.
  const { pathname } = useLocation()
  const propositions = useAsync(() => listerAffectations('propose'), [pathname])
  const messages = useAsync(() => listerMessages('a_valider'), [pathname])
  const nombres: Record<Compteur, number> = {
    propositions: propositions.data?.length ?? 0,
    messages: messages.data?.length ?? 0,
  }

  return (
    <div className="shell">
      <header className="topbar">
        <img className="w2k-logo w2k-logo--light" src="/logo.png" alt="Work 2000 — au cœur de l'emploi" />
        <img className="w2k-logo w2k-logo--dark" src="/logo-sombre.png" alt="Work 2000 — au cœur de l'emploi" />
      </header>
      <nav className="menu" aria-label="Navigation principale">
        {ENTREES.map((e) => {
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
      <main className="contenu">
        <Outlet />
      </main>
    </div>
  )
}
