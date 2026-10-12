import { ApiError } from '../api/client'

interface Props {
  error: Error
}

/** Affiche une erreur de l'API en toutes lettres ; sur un refus d'accès (401), propose de se connecter. */
export function ErrorBanner({ error }: Props) {
  const nonConnecte = error instanceof ApiError && error.status === 401
  const message = error instanceof ApiError ? error.detail : error.message

  return (
    <div className="alerte" role="alert">
      <span aria-hidden="true">✖</span>
      <div>
        <div>{message}</div>
        {nonConnecte && (
          <p style={{ margin: '8px 0 0' }}>
            <a href="/connexion">Se connecter</a>
          </p>
        )}
      </div>
    </div>
  )
}
