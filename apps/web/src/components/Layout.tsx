import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { listerAffectations } from '../api/missions'
import { useAsync } from '../hooks/useAsync'

const ENTREES = [
  { vers: '/a-valider', libelle: 'À valider', compteur: true },
  { vers: '/missions', libelle: 'Missions' },
  { vers: '/interimaires', libelle: 'Intérimaires' },
  { vers: '/perimetres', libelle: 'Périmètres' },
  { vers: '/envois', libelle: 'Envois' },
  { vers: '/conformite', libelle: 'Conformité' },
]

/** Cadre de l'application : barre du haut, menu et zone de contenu. */
export function Layout() {
  // Le compteur est rechargé à chaque changement de page : il reste juste après une validation.
  const { pathname } = useLocation()
  const enAttente = useAsync(() => listerAffectations('propose'), [pathname])
  const nombre = enAttente.data?.length ?? 0

  return (
    <div className="shell">
      <header className="topbar">
        <img className="w2k-logo w2k-logo--light" src="/logo.png" alt="Work 2000 — au cœur de l'emploi" />
        <img className="w2k-logo w2k-logo--dark" src="/logo-sombre.png" alt="Work 2000 — au cœur de l'emploi" />
      </header>
      <nav className="menu" aria-label="Navigation principale">
        {ENTREES.map((e) => (
          <NavLink key={e.vers} to={e.vers}>
            {e.libelle}
            {e.compteur && nombre > 0 && (
              <span className="compteur" aria-label={`${nombre} en attente`}>
                {nombre}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <main className="contenu">
        <Outlet />
      </main>
    </div>
  )
}
