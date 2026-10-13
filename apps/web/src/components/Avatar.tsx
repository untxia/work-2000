import { degradePersonne } from '../lib/couleurs'

/** Initiales d'un nom : première lettre du premier et du dernier mot (« Nadia Benali » → « NB »). */
export function initiales(nom: string): string {
  const mots = nom.trim().split(/\s+/).filter(Boolean)
  if (mots.length === 0) return '?'
  const premiere = mots[0][0]
  const derniere = mots.length > 1 ? mots[mots.length - 1][0] : ''
  return (premiere + derniere).toUpperCase()
}

/**
 * Pastille ronde d'une personne : initiales sur un dégradé de sa couleur. Décorative (le nom est écrit à côté).
 * `cle` (`interimaire:12`, `candidat:7`) donne une couleur propre à chaque personne ; sans elle, la couleur est
 * calculée sur le nom.
 */
export function Avatar({ nom, taille = 32, cle }: { nom: string; taille?: number; cle?: string }) {
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: taille, height: taille, fontSize: taille * 0.4, background: degradePersonne(cle ?? nom) }}
    >
      {initiales(nom)}
    </span>
  )
}
