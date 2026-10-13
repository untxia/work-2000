import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface Props {
  /** Phrase qui dit pourquoi c'est vide. */
  texte: string
  /** Action proposée pour sortir de l'état vide (facultative). */
  action?: { libelle: string; vers: string } | { libelle: string; onClick: () => void }
  children?: ReactNode
}

/** Liste vide : une illustration légère, ce qui se passe, et le bouton pour avancer. */
export function EtatVide({ texte, action, children }: Props) {
  return (
    <div className="card vide etat-vide">
      <svg viewBox="0 0 64 48" className="illustration-vide" aria-hidden="true">
        <rect x="6" y="10" width="52" height="32" rx="6" />
        <path d="M6 18h52M18 6v8M46 6v8" />
        <circle cx="32" cy="30" r="5" />
      </svg>
      <p>{texte}</p>
      {children}
      {action &&
        ('vers' in action ? (
          <Link className="btn" to={action.vers}>
            {action.libelle}
          </Link>
        ) : (
          <button type="button" className="btn" onClick={action.onClick}>
            {action.libelle}
          </button>
        ))}
    </div>
  )
}
