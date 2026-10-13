import { Link, type LinkProps } from 'react-router-dom'

const FICHE = /^\/[a-z-]+\/\d+$/

function chemin(to: LinkProps['to']): string {
  return typeof to === 'string' ? to : (to.pathname ?? '')
}

/**
 * Lien interne avec transition de page (View Transitions API : fondu et glissement, ignorés si le
 * navigateur ne les gère pas ou si l'utilisateur demande moins d'animations).
 *
 * Depuis une liste, un lien vers une fiche (`/missions/12`) porte le nom de transition `carte-ouverte` :
 * le titre de la fiche (`.entete h1`, voir styles/app.css) le porte aussi, et le navigateur anime l'un
 * vers l'autre, comme une carte qui s'ouvre. Le nom n'est posé qu'au clic, juste avant la navigation,
 * car deux éléments d'une même page ne peuvent pas le partager.
 */
export function Lien({ to, onClick, ...reste }: LinkProps) {
  return (
    <Link
      to={to}
      viewTransition
      onClick={(e) => {
        onClick?.(e)
        const enListe = !FICHE.test(window.location.pathname)
        const modifie = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0
        if (!e.defaultPrevented && !modifie && enListe && FICHE.test(chemin(to))) {
          e.currentTarget.style.setProperty('view-transition-name', 'carte-ouverte')
        }
      }}
      {...reste}
    />
  )
}
