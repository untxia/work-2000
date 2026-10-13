/**
 * Le nom « VYRA » en lettres tracées (angulaires, à la manière du logo), sans dépendre d'une police : il prend la
 * couleur du texte (`currentColor`). Mêmes tracés que public/marque/ (voir apps/web/public/marque/logo-horizontal.svg).
 */
const LETTRES = [
  'M3 4 L15 36 L27 4',
  'M41 4 L53 20 L65 4 M53 20 V36',
  'M81 36 V4 H97 L103 9 V16 L97 20 H81 M93 20 L103 36',
  'M117 36 L129 4 L141 36 M122 26 H136',
]

export function NomVyra({ hauteur = 22, anime = false }: { hauteur?: number; anime?: boolean }) {
  return (
    <svg
      viewBox="0 0 144 40"
      height={hauteur}
      width={(hauteur * 144) / 40}
      role="img"
      aria-label="Vyra"
      className={anime ? 'nom-vyra anime' : 'nom-vyra'}
    >
      {LETTRES.map((d, i) => (
        <path
          key={d}
          d={d}
          pathLength={1}
          style={{ animationDelay: `${1.0 + i * 0.14}s` }}
          fill="none"
          stroke="currentColor"
          strokeWidth="5.5"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      ))}
    </svg>
  )
}
