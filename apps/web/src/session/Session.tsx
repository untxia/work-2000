import { createContext, useContext, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { monProfil, type Profil } from '../api/auth'
import { ApiError } from '../api/client'
import { ErrorBanner } from '../components/ErrorBanner'
import { useAsync } from '../hooks/useAsync'

const ContexteProfil = createContext<Profil | null>(null)

/** Fournit un profil sans passer par l'API ; utilisé par les tests. */
export const ProfilProvider = ContexteProfil.Provider

/** Profil de la personne connectée. À utiliser seulement sous `<Session>`. */
export function useProfil(): Profil {
  const profil = useContext(ContexteProfil)
  if (!profil) throw new Error('useProfil doit être utilisé sous <Session>')
  return profil
}

/**
 * Charge le profil au démarrage. Sans session valide, renvoie vers la page de connexion ;
 * en développement sans compte, l'API ouvre l'accès et aucune connexion n'est demandée.
 */
export function Session({ children }: { children: ReactNode }) {
  const { data: profil, error, loading } = useAsync(monProfil, [])

  if (error instanceof ApiError && error.status === 401) return <Navigate to="/connexion" replace />
  if (error) return <ErrorBanner error={error} />
  if (loading || !profil) return <p className="muted" style={{ padding: 24 }}>Chargement…</p>
  return <ContexteProfil.Provider value={profil}>{children}</ContexteProfil.Provider>
}
