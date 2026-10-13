/**
 * Décor de la barre du haut : des créneaux inclinés de hauteurs variées, comme un planning vu de profil et
 * comme les pièces du logo. Purement décoratif (caché aux lecteurs d'écran) ; il dérive lentement si les
 * animations ne sont pas réduites (styles/app.css).
 */
const BARRES = [
  { x: 0, h: 22 }, { x: 34, h: 38 }, { x: 68, h: 28 }, { x: 102, h: 52 }, { x: 136, h: 34 },
  { x: 170, h: 60 }, { x: 204, h: 44 }, { x: 238, h: 30 }, { x: 272, h: 56 }, { x: 306, h: 40 },
  { x: 340, h: 24 }, { x: 374, h: 48 }, { x: 408, h: 36 }, { x: 442, h: 58 }, { x: 476, h: 30 },
]

export function MotifEntete() {
  // Les barres sont dupliquées : la dérive horizontale boucle sans à-coup.
  const tout = [...BARRES, ...BARRES.map((b) => ({ ...b, x: b.x + 510 }))]
  return (
    <svg className="motif-entete" viewBox="0 0 1020 64" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="motif-degrade" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#7a5cff" />
          <stop offset="1" stopColor="#19e0ff" />
        </linearGradient>
      </defs>
      <g className="motif-barres">
        {tout.map((b) => (
          <polygon
            key={b.x}
            points={`${b.x},64 ${b.x + 22},64 ${b.x + 22 + b.h * 0.45},${64 - b.h} ${b.x + b.h * 0.45},${64 - b.h}`}
            fill="url(#motif-degrade)"
          />
        ))}
      </g>
    </svg>
  )
}
