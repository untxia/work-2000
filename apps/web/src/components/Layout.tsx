import { NavLink, Outlet } from 'react-router-dom'

const ENTREES = [
  { vers: '/perimetres', libelle: 'Périmètres' },
  { vers: '/envois', libelle: 'Envois' },
]

/** Cadre de l'application : barre du haut, menu et zone de contenu. */
export function Layout() {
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
          </NavLink>
        ))}
      </nav>
      <main className="contenu">
        <Outlet />
      </main>
    </div>
  )
}
