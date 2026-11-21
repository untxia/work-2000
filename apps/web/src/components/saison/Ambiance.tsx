import type { CSSProperties, ReactNode } from 'react'

const v = (nom: string) => `var(${nom})`

/** Positions, rythmes et tailles calculés (jamais au hasard) : le décor est le même à chaque affichage. */
const rythme = (k: number, base = 6) =>
  ({
    '--x': `${(k * 37 + 7) % 100}%`,
    '--delai': `${-((k * 1.37) % base).toFixed(2)}s`,
    '--duree': `${(base + (k % 5) * 1.3).toFixed(1)}s`,
    '--echelle': (0.7 + (k % 4) * 0.18).toFixed(2),
  }) as CSSProperties

type Particule = 'neige' | 'feuilles' | 'petales' | 'coeurs' | 'pluie' | 'confettis' | 'rubans'

const COULEURS_FEUILLES = ['--saison-feuille-1', '--saison-feuille-2', '--saison-feuille-3']
const COULEURS_CONFETTIS = ['--saison-or', '--saison-rose', '--saison-mer', '--saison-vert-clair', '--saison-violet']

function forme(type: Particule, k: number): ReactNode {
  switch (type) {
    case 'neige':
      return <circle cx="6" cy="6" r={2 + (k % 3)} fill={v('--saison-blanc')} stroke={v('--saison-gris-clair')} strokeWidth="0.5" />
    case 'feuilles':
      return (
        <path d="M6 0 C12 3 12 9 6 12 C0 9 0 3 6 0 Z M6 0 V12" fill={v(COULEURS_FEUILLES[k % 3])} stroke={v('--saison-bois')} strokeWidth="0.5" />
      )
    case 'petales':
      return <ellipse cx="6" cy="6" rx="3" ry="5" fill={v('--saison-rose-clair')} />
    case 'coeurs':
      return <path d="M6 11 C1 7 0 4 2.5 2 C4 1 5.5 2 6 3 C6.5 2 8 1 9.5 2 C12 4 11 7 6 11 Z" fill={v(k % 2 ? '--saison-rouge' : '--saison-rose')} />
    case 'pluie':
      return <path d="M6 0 L4 10" stroke={v('--saison-mer')} strokeWidth="1.4" strokeLinecap="round" />
    case 'confettis':
      return <rect x="3" y="2" width="5" height="8" rx="1" fill={v(COULEURS_CONFETTIS[k % COULEURS_CONFETTIS.length])} />
    case 'rubans':
      return (
        <path d="M6 1 c-4 -1 -4 6 0 8 c4 -2 4 -9 0 -8 z M5 8 l-3 4 M7 8 l3 4" fill="none" stroke={v('--saison-rose')} strokeWidth="1.8" strokeLinecap="round" />
      )
  }
}

/** Ce qui tombe (neige, feuilles, pétales, pluie, confettis) ou monte (cœurs, rubans roses) dans l'en-tête. */
export function Particules({ type, nombre = 18 }: { type: Particule; nombre?: number }) {
  return (
    <>
      {Array.from({ length: nombre }, (_, k) => (
        <span key={k} className={`particule ${type}`} style={rythme(k, type === 'pluie' ? 1.2 : 7)}>
          <svg viewBox="0 0 12 12" width="12" height="12">
            {forme(type, k)}
          </svg>
        </span>
      ))}
    </>
  )
}

/** Feux d'artifice : des gerbes qui éclatent l'une après l'autre. */
export function FeuxArtifice() {
  const gerbes = [
    { x: '18%', y: 30, couleur: '--saison-or' },
    { x: '46%', y: 24, couleur: '--saison-rose' },
    { x: '70%', y: 34, couleur: '--saison-mer' },
    { x: '88%', y: 22, couleur: '--saison-vert-clair' },
  ]
  return (
    <>
      {gerbes.map((g, k) => (
        <svg key={k} className="gerbe" viewBox="-30 -30 60 60" width="60" height="60" style={{ left: g.x, top: g.y - 30, '--delai': `${-k * 0.9}s` } as CSSProperties}>
          {Array.from({ length: 14 }, (_, r) => {
            const angle = (r / 14) * Math.PI * 2
            return (
              <line key={r} x1={Math.cos(angle) * 6} y1={Math.sin(angle) * 6} x2={Math.cos(angle) * 26} y2={Math.sin(angle) * 26} stroke={v(g.couleur)} strokeWidth="1.8" strokeLinecap="round" />
            )
          })}
        </svg>
      ))}
    </>
  )
}

/** Un soleil dont les rayons tournent doucement. */
export function Soleil({ x = '58%' }: { x?: string }) {
  return (
    <svg className="soleil-saison" viewBox="-30 -30 60 60" width="64" height="64" style={{ left: x }}>
      <g className="rayons">
        {Array.from({ length: 12 }, (_, r) => (
          <line key={r} x1="0" y1="-17" x2="0" y2="-27" stroke={v('--saison-or')} strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${r * 30})`} />
        ))}
      </g>
      <circle r="13" fill={v('--saison-jaune')} stroke={v('--saison-or')} strokeWidth="1.5" />
    </svg>
  )
}

/** La mer en bas de l'en-tête : deux vagues qui roulent. */
export function Mer() {
  const vague = 'M0 14 Q 25 4 50 14 T 100 14 T 150 14 T 200 14 V 30 H 0 Z'
  return (
    <div className="mer-saison">
      <svg className="vague lente" viewBox="0 0 200 30" preserveAspectRatio="none">
        <path d={vague} fill={v('--saison-mer')} opacity=".55" />
      </svg>
      <svg className="vague rapide" viewBox="0 0 200 30" preserveAspectRatio="none">
        <path d={vague} fill={v('--saison-mer-fonce')} opacity=".7" />
      </svg>
    </div>
  )
}

/** Montagnes enneigées au loin. */
export function Montagnes() {
  return (
    <svg className="montagnes-saison" viewBox="0 0 400 60" preserveAspectRatio="none">
      <path d="M0 60 L60 14 L100 40 L160 4 L230 46 L280 18 L340 44 L400 10 V60 Z" fill={v('--saison-montagne')} opacity=".55" />
      <path d="M148 14 L160 4 L172 14 L166 12 L160 16 L154 12 Z M270 26 L280 18 L290 26 L284 24 L280 27 Z" fill={v('--saison-blanc')} />
    </svg>
  )
}

/** Des fleurs qui poussent et se balancent en bas de l'en-tête. */
export function Fleurs({ nombre = 12 }: { nombre?: number }) {
  const couleurs = ['--saison-rose', '--saison-jaune', '--saison-violet', '--saison-blanc', '--saison-rouge']
  return (
    <>
      {Array.from({ length: nombre }, (_, k) => (
        <svg key={k} className="fleur" viewBox="0 0 20 40" width="20" height="40" style={rythme(k, 5)}>
          <path d="M10 40 V14" stroke={v('--saison-vert')} strokeWidth="1.6" />
          <path d="M10 30 C4 28 3 24 4 22 C8 23 10 26 10 30 Z" fill={v('--saison-vert-clair')} />
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="10" cy="7" rx="3" ry="5" fill={v(couleurs[k % couleurs.length])} transform={`rotate(${a} 10 12)`} />
          ))}
          <circle cx="10" cy="12" r="2.4" fill={v('--saison-or')} />
        </svg>
      ))}
    </>
  )
}

/** Des oiseaux qui traversent en battant des ailes, ou des papillons. */
export function Volants({ type, nombre = 4 }: { type: 'oiseaux' | 'papillons'; nombre?: number }) {
  return (
    <>
      {Array.from({ length: nombre }, (_, k) => (
        <div key={k} className={`volant ${type}`} style={{ ...rythme(k, 16), top: `${10 + ((k * 23) % 50)}%` } as CSSProperties}>
          <svg viewBox="0 0 24 16" width="24" height="16">
            {type === 'oiseaux' ? (
              <path className="ailes" d="M1 8 Q6 1 12 8 Q18 1 23 8" stroke={v('--saison-noir')} strokeWidth="1.6" fill="none" />
            ) : (
              <g className="ailes">
                <path d="M12 8 C6 0 1 4 4 9 C6 12 10 11 12 8 Z M12 8 C18 0 23 4 20 9 C18 12 14 11 12 8 Z" fill={v(k % 2 ? '--saison-orange' : '--saison-violet')} />
              </g>
            )}
          </svg>
        </div>
      ))}
    </>
  )
}

/** Le lapin de Pâques qui traverse en sautant, et des œufs posés dans l'herbe. */
export function LapinEtOeufs() {
  const couleurs = ['--saison-rose', '--saison-jaune', '--saison-mer', '--saison-violet', '--saison-vert-clair']
  return (
    <>
      <div className="lapin" style={{ '--duree': '22s', '--delai': '-3s' } as CSSProperties}>
        <svg viewBox="0 0 50 50" width="50" height="50">
          <ellipse cx="22" cy="34" rx="15" ry="11" fill={v('--saison-gris-clair')} />
          <circle cx="36" cy="22" r="8" fill={v('--saison-gris-clair')} />
          <ellipse cx="34" cy="8" rx="2.6" ry="9" fill={v('--saison-gris-clair')} />
          <ellipse cx="39" cy="8" rx="2.6" ry="9" fill={v('--saison-gris-clair')} />
          <ellipse cx="39" cy="8" rx="1.2" ry="6" fill={v('--saison-rose-clair')} />
          <circle cx="39" cy="21" r="1.2" fill={v('--saison-noir')} />
          <circle cx="7" cy="32" r="4" fill={v('--saison-blanc')} />
        </svg>
      </div>
      {Array.from({ length: 7 }, (_, k) => (
        <svg key={k} className="oeuf" viewBox="0 0 16 20" width="16" height="20" style={{ left: `${8 + k * 13}%` }}>
          <ellipse cx="8" cy="11" rx="6.5" ry="8.5" fill={v(couleurs[k % couleurs.length])} />
          <path d="M2 10 q3 -3 6 0 t6 0" stroke={v('--saison-blanc')} strokeWidth="1.4" fill="none" />
        </svg>
      ))}
    </>
  )
}

/** Une guirlande lumineuse le long du haut de l'en-tête. */
export function Guirlande({ nombre = 26 }: { nombre?: number }) {
  const couleurs = ['--saison-rouge', '--saison-or', '--saison-vert', '--saison-mer']
  return (
    <svg className="guirlande" viewBox="0 0 520 22" preserveAspectRatio="none">
      <path d="M0 4 Q 10 14 20 4 T 40 4 T 60 4 T 80 4 T 100 4 T 120 4 T 140 4 T 160 4 T 180 4 T 200 4 T 220 4 T 240 4 T 260 4 T 280 4 T 300 4 T 320 4 T 340 4 T 360 4 T 380 4 T 400 4 T 420 4 T 440 4 T 460 4 T 480 4 T 500 4 T 520 4" stroke={v('--saison-sapin')} strokeWidth="1.2" fill="none" />
      {Array.from({ length: nombre }, (_, k) => (
        <circle key={k} className="ampoule" cx={10 + k * 20} cy="10" r="3.4" fill={v(couleurs[k % couleurs.length])} style={{ animationDelay: `${-(k % 4) * 0.4}s` }} />
      ))}
    </svg>
  )
}

/** Un sapin décoré, ses boules qui scintillent. */
export function Sapin({ x }: { x: string }) {
  return (
    <svg className="sapin" viewBox="0 0 40 60" width="40" height="60" style={{ left: x }}>
      <path d="M20 2 L34 24 H27 L37 40 H28 L38 54 H2 L12 40 H3 L13 24 H6 Z" fill={v('--saison-sapin')} />
      <rect x="17" y="54" width="6" height="6" fill={v('--saison-bois')} />
      <path d="M20 0 l2 4 4 .4 -3 2.6 1 4 -4 -2.2 -4 2.2 1 -4 -3 -2.6 4 -.4z" fill={v('--saison-or')} />
      {[
        [14, 30, '--saison-rouge'],
        [26, 34, '--saison-or'],
        [11, 46, '--saison-mer'],
        [29, 48, '--saison-rouge'],
        [20, 20, '--saison-mer'],
      ].map(([x, y, c], k) => (
        <circle key={k} className="ampoule" cx={x} cy={y} r="2.3" fill={v(c as string)} style={{ animationDelay: `${-k * 0.3}s` }} />
      ))}
    </svg>
  )
}
