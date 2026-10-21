import { useState } from 'react'

interface Props {
  id: string
  libelle: string
  value: string
  onChange: (valeur: string) => void
  /** `current-password` à la connexion, `new-password` quand on en choisit un : le navigateur propose le bon. */
  autoComplete: 'current-password' | 'new-password'
  required?: boolean
  minLength?: number
}

/**
 * Champ de mot de passe avec l'œil pour l'afficher ou le masquer. Le bouton dit son état par son libellé et
 * `aria-pressed`, pas seulement par l'icône.
 */
export function ChampMotDePasse({ id, libelle, value, onChange, autoComplete, required = true, minLength }: Props) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="champ">
      <label htmlFor={id}>{libelle}</label>
      <div className="champ-mot-de-passe">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="oeil"
          aria-pressed={visible}
          aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          title={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          onClick={() => setVisible((v) => !v)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="icone">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="M4 20L20 4" />}
          </svg>
        </button>
      </div>
    </div>
  )
}
