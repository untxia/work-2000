import { NavLink } from 'react-router-dom'
import type { Compteur, EntreeMenu } from '../lib/navigation'
import { IconeMenu } from './IconeMenu'

interface Props {
  /** Entrées déjà filtrées selon le rôle. */
  entrees: EntreeMenu[]
  nombres: Record<Compteur, number>
  /** Rangé : icônes seules (le nom reste lu par les lecteurs d'écran et affiché en info-bulle). */
  reduit: boolean
  onBascule: () => void
}

/**
 * Menu de gauche. Il suit la lecture quand on fait défiler la page (voir `.menu` dans styles/app.css) et se range en
 * icônes avec le bouton du haut ; un second clic redonne les noms. Les compteurs restent visibles dans les deux cas.
 */
export function MenuLateral({ entrees, nombres, reduit, onBascule }: Props) {
  return (
    <nav className="menu" aria-label="Navigation principale">
      <button
        type="button"
        className="menu-bascule"
        aria-expanded={!reduit}
        aria-label={reduit ? 'Déployer le menu' : 'Ranger le menu'}
        title={reduit ? 'Déployer le menu' : 'Ranger le menu'}
        onClick={onBascule}
      >
        <span aria-hidden="true" className="chevron-menu">
          {reduit ? '»' : '«'}
        </span>
        <span className="libelle-menu">Ranger le menu</span>
      </button>
      {entrees.map((e) => {
        const nombre = e.compteur ? nombres[e.compteur] : 0
        return (
          <NavLink key={e.vers} to={e.vers} viewTransition title={e.libelle}>
            <IconeMenu vers={e.vers} />
            <span className="libelle-menu">{e.libelle}</span>
            {nombre > 0 && (
              <span className="compteur" aria-label={`${nombre} en attente`}>
                {nombre}
              </span>
            )}
          </NavLink>
        )
      })}
    </nav>
  )
}
