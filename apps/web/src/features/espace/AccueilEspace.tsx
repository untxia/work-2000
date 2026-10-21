import { Navigate } from 'react-router-dom'
import { useEspace } from './EspaceContexte'

/** Page d'arrivée de l'espace : le planning pour un intérimaire, le profil pour un candidat. */
export function AccueilEspace() {
  const { profil } = useEspace()
  return <Navigate to={profil.type === 'interimaire' ? '/mon-espace/planning' : '/mon-espace/profil'} replace />
}
