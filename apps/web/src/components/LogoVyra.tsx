import { useId } from 'react'

/**
 * Marque de Vyra : un V dont la branche droite est faite de créneaux qui montent (le planning), avec
 * une étincelle en orbite (le rapprochement entre une personne et une mission). Dégradé violet → cyan.
 * Même dessin que public/vyra-mark.svg et public/marque/ (fichiers de la marque) et que la scène 3D (Logo3D).
 *
 * `anime` : les pièces entrent l'une après l'autre et l'anneau tourne (écran de lancement, styles/lancement.css).
 */
export function LogoVyra({ taille = 40, titre, anime = false }: { taille?: number; titre?: string; anime?: boolean }) {
  // Les identifiants de dégradé doivent être uniques si le logo est affiché plusieurs fois.
  const id = useId().replace(/:/g, '')
  return (
    <svg
      viewBox="0 0 64 64"
      width={taille}
      height={taille}
      role={titre ? 'img' : undefined}
      aria-label={titre}
      aria-hidden={titre ? undefined : true}
      className={anime ? 'logo-vyra anime' : 'logo-vyra'}
    >
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#7a5cff" />
          <stop offset="1" stopColor="#3fa0ff" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#3fa0ff" />
          <stop offset="1" stopColor="#19e0ff" />
        </linearGradient>
      </defs>
      <polygon className="piece p1" points="2,6 15.5,6 35,53 32,58 28,58" fill={`url(#${id}a)`} />
      <polygon className="piece p2" points="27.5,53.84 40.5,53.84 48,38.24 35,38.24" fill={`url(#${id}b)`} />
      <polygon className="piece p3" points="37,34.08 50,34.08 56.5,20.56 43.5,20.56" fill={`url(#${id}b)`} opacity=".85" />
      <polygon className="piece p4" points="45.5,16.4 58.5,16.4 62,9.12 49,9.12" fill={`url(#${id}b)`} opacity=".7" />
      <circle className="etincelle" cx="30" cy="16" r="3.2" fill="#19e0ff" />
      <circle className="anneau" cx="30" cy="16" r="7" fill="none" stroke="#19e0ff" strokeWidth="1" opacity=".5" />
    </svg>
  )
}
