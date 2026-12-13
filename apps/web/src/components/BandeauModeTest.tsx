import type { Profil } from '../api/auth'

/** Rappel permanent quand Vyra est ouvert sans connexion (mode test de l'API, ou développement sans compte). */
export function BandeauModeTest({ via }: { via: Profil['via'] }) {
  if (via !== 'acces_ouvert') return null
  return (
    <p className="bandeau-test" role="status">
      <span aria-hidden="true">⚠ </span>Mode test : accès sans connexion, en administrateur. N'y mettez que des données
      fictives.
    </p>
  )
}
