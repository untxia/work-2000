import { useState } from 'react'
import { ApiError, enregistrerCleApi } from '../api/client'

interface Props {
  error: Error
}

/** Affiche une erreur de l'API en toutes lettres ; sur un refus d'accès (401), propose de saisir la clé. */
export function ErrorBanner({ error }: Props) {
  const [cle, setCle] = useState('')
  const refus = error instanceof ApiError && error.status === 401
  const message = error instanceof ApiError ? error.detail : error.message

  return (
    <div className="alerte" role="alert">
      <span aria-hidden="true">✖</span>
      <div>
        <div>{message}</div>
        {refus && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              enregistrerCleApi(cle)
              window.location.reload()
            }}
          >
            <label htmlFor="cle-api">Clé d'accès à l'API</label>
            <input id="cle-api" type="password" value={cle} onChange={(e) => setCle(e.target.value)} />
            <button type="submit" className="btn petit" disabled={cle === ''}>
              Enregistrer
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
