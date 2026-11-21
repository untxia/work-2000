import type { CSSProperties, ReactNode } from 'react'

const v = (nom: string) => `var(${nom})`

/** Petit symbole posé au début de la banderole (moustache de Movember, ruban rose…). */
export type Embleme = 'moustache' | 'ruban-rose' | 'coeur' | 'etoile' | 'sapin' | 'soleil'

function Symbole({ embleme }: { embleme: Embleme }) {
  switch (embleme) {
    case 'moustache':
      return (
        <path
          d="M14 9 C11 6 5 6 2 10 C1 11.5 0 11 0 10 C0 13.5 4 14.5 7.5 13 C10 12 12.5 11 14 10.6 C15.5 11 18 12 20.5 13 C24 14.5 28 13.5 28 10 C28 11 27 11.5 26 10 C23 6 17 6 14 9 Z"
          fill={v('--saison-moustache')}
          transform="translate(2 2)"
        />
      )
    case 'ruban-rose':
      return <path d="M14 3 c-6 -2 -6 8 0 12 c6 -4 6 -14 0 -12 z M12 13 l-5 9 M16 13 l5 9" fill="none" stroke={v('--saison-rose')} strokeWidth="3" strokeLinecap="round" />
    case 'coeur':
      return <path d="M14 22 C4 14 2 8 7 4 C10 2 13 4 14 6 C15 4 18 2 21 4 C26 8 24 14 14 22 Z" fill={v('--saison-rouge')} />
    case 'etoile':
      return <path d="M14 1 l3.5 8 8.5 .7 -6.5 5.6 2 8.3 -7.5 -4.5 -7.5 4.5 2 -8.3 -6.5 -5.6 8.5 -.7 z" fill={v('--saison-or')} />
    case 'sapin':
      return <path d="M14 0 L24 18 H4 Z M12 18 h4 v5 h-4 z" fill={v('--saison-sapin')} />
    case 'soleil':
      return <circle cx="14" cy="12" r="9" fill={v('--saison-or')} />
  }
}

/** Banderole de tissu tirée par une corde : le texte du mois, qui ondule au vent. */
function Banderole({ texte, embleme, x }: { texte: string; embleme?: Embleme; x: number }) {
  const decalage = embleme ? 36 : 12
  const largeur = Math.round(texte.length * 7.1) + decalage + 14
  return (
    <g transform={`translate(${x} 6)`}>
      <g className="banderole">
        <path d={`M0 2 h${largeur} l10 13 l-10 13 h-${largeur} z`} fill={v('--saison-banderole')} stroke={v('--saison-banderole-bord')} strokeWidth="1" />
        {embleme && (
          <g transform="translate(5 2) scale(.9)">
            <Symbole embleme={embleme} />
          </g>
        )}
        <text x={decalage} y="19.5" className="texte-banderole" fill={v('--saison-texte-banderole')}>
          {texte}
        </text>
      </g>
    </g>
  )
}

/** Longueur totale (en unités SVG) d'un convoi : véhicule, corde et banderole. */
const longueur = (texte: string, embleme?: Embleme, vehicule = 96) => vehicule + 26 + Math.round(texte.length * 7.1) + (embleme ? 36 : 12) + 30

/** Ce qui vole dans le ciel de l'en-tête, de droite à gauche, en boucle. */
function Convoi({ duree, delai, largeur, children }: { duree: number; delai: number; largeur: number; children: ReactNode }) {
  const style = { '--duree': `${duree}s`, '--delai': `${-delai}s`, width: `${largeur}px` } as CSSProperties
  return (
    <div className="convoi" style={style}>
      <svg viewBox={`0 0 ${largeur} 40`} width={largeur} height="40">
        {children}
      </svg>
    </div>
  )
}

/** Un avion à hélice qui tire la banderole du mois. */
export function AvionBanderole({ texte, embleme, duree = 26, delai = 9 }: { texte: string; embleme?: Embleme; duree?: number; delai?: number }) {
  const largeur = longueur(texte, embleme)
  return (
    <Convoi duree={duree} delai={delai} largeur={largeur}>
      <g className="vehicule-vol">
        <path d="M14 18 C14 12 22 10 40 10 L80 11 L92 2 L98 2 L94 14 C96 16 96 22 92 24 L40 26 C22 26 14 24 14 18 Z" fill={v('--saison-blanc')} stroke={v('--saison-gris')} strokeWidth="1" />
        <path d="M22 14 C24 11 30 11 32 12 L32 16 L22 16 Z" fill={v('--saison-mer')} />
        <path d="M42 19 L72 19 L58 24 L48 24 Z" fill={v('--saison-rouge')} />
        <path d="M80 12 L92 2 L98 2 L94 13 Z" fill={v('--saison-rouge')} />
        <rect x="40" y="16" width="34" height="2" fill={v('--saison-rouge')} />
        <ellipse className="helice" cx="12" cy="18" rx="1.6" ry="9" fill={v('--saison-gris')} />
        <circle cx="13.5" cy="18" r="2" fill={v('--saison-gris')} />
      </g>
      <path d="M96 18 L122 20" stroke={v('--saison-gris')} strokeWidth="0.9" />
      <Banderole texte={texte} embleme={embleme} x={122} />
    </Convoi>
  )
}

/** Le traîneau du Père Noël, tiré par deux rennes, qui porte la banderole de décembre. */
export function TraineauBanderole({ texte, embleme, duree = 28, delai = 9 }: { texte: string; embleme?: Embleme; duree?: number; delai?: number }) {
  const largeur = longueur(texte, embleme, 110)
  const renne = (x: number) => (
    <g transform={`translate(${x} 0)`} className="renne">
      <path d="M6 18 C6 13 22 13 24 17 L26 22 L22 22 L20 19 L10 19 L8 23 L4 23 Z" fill={v('--saison-bois')} />
      <path d="M2 14 C2 10 6 9 8 12 L9 17 L5 18 Z" fill={v('--saison-bois')} />
      <path d="M3 10 l-2 -6 M3 10 l2 -6 M4 6 l3 -2" stroke={v('--saison-bois')} strokeWidth="1" />
      <circle cx="2" cy="13.5" r="1.3" fill={v('--saison-rouge')} />
      <path className="patte" d="M8 22 l-2 6 M20 22 l2 6" stroke={v('--saison-bois')} strokeWidth="1.6" />
    </g>
  )
  return (
    <Convoi duree={duree} delai={delai} largeur={largeur}>
      <g className="vehicule-vol">
        {renne(0)}
        {renne(28)}
        <path d="M25 19 L62 22" stroke={v('--saison-or')} strokeWidth="0.8" />
        <path d="M62 16 h34 c4 0 6 3 6 6 v4 h-38 z" fill={v('--saison-rouge')} />
        <path d="M60 30 h44 c3 0 4 -2 4 -4" stroke={v('--saison-or')} strokeWidth="1.6" fill="none" />
        <circle cx="84" cy="10" r="4" fill={v('--saison-peau-1')} />
        <path d="M80 9 C80 3 90 3 90 8 Z" fill={v('--saison-rouge')} />
        <path d="M80 12 C82 18 86 18 88 12 Z" fill={v('--saison-blanc')} />
        <rect x="78" y="14" width="12" height="4" fill={v('--saison-rouge')} />
        <rect x="92" y="10" width="8" height="7" rx="1" fill={v('--saison-vert')} />
      </g>
      <path d="M108 22 L136 20" stroke={v('--saison-gris')} strokeWidth="0.9" />
      <Banderole texte={texte} embleme={embleme} x={136} />
    </Convoi>
  )
}

/** Un véhicule qui roule en bas de l'en-tête, de gauche à droite (bus de la rentrée, vélo, voilier…). */
export function Roulant({ type, duree, delai = 0 }: { type: 'bus' | 'velo' | 'voilier'; duree: number; delai?: number }) {
  const style = { '--duree': `${duree}s`, '--delai': `${-delai}s` } as CSSProperties
  return (
    <div className={`roulant ${type}`} style={style}>
      {type === 'bus' && (
        <svg viewBox="0 0 120 56" width="120" height="56">
          <rect x="2" y="8" width="112" height="38" rx="7" fill={v('--saison-jaune')} stroke={v('--saison-orange')} strokeWidth="1.5" />
          {[10, 30, 50, 70, 90].map((x) => (
            <rect key={x} x={x} y="14" width="15" height="12" rx="2" fill={v('--saison-mer')} />
          ))}
          <text x="58" y="40" textAnchor="middle" className="texte-bus" fill={v('--saison-noir')}>
            ÉCOLE
          </text>
          {[26, 92].map((x) => (
            <g key={x} className="roue" style={{ transformOrigin: `${x}px 47px` }}>
              <circle cx={x} cy="47" r="8" fill={v('--saison-noir')} />
              <path d={`M${x - 6} 47 h12 M${x} 41 v12`} stroke={v('--saison-gris-clair')} strokeWidth="1.5" />
            </g>
          ))}
        </svg>
      )}
      {type === 'velo' && (
        <svg viewBox="0 0 70 70" width="70" height="70">
          {[14, 54].map((x) => (
            <g key={x} className="roue" style={{ transformOrigin: `${x}px 56px` }}>
              <circle cx={x} cy="56" r="11" fill="none" stroke={v('--saison-noir')} strokeWidth="2" />
              <path d={`M${x - 11} 56 h22 M${x} 45 v22`} stroke={v('--saison-gris')} strokeWidth="0.8" />
            </g>
          ))}
          <path d="M14 56 L28 38 L48 38 L54 56 M28 38 L34 56 L48 38 M26 34 h6" stroke={v('--saison-vert')} strokeWidth="2.4" fill="none" />
          <path d="M48 38 L50 30 h5" stroke={v('--saison-noir')} strokeWidth="2" fill="none" />
          <rect x="27" y="14" width="12" height="19" rx="5" fill={v('--saison-orange')} transform="rotate(18 33 24)" />
          <circle cx="38" cy="9" r="6" fill={v('--saison-peau-2')} />
          <path d="M32 7 C32 1 44 1 44 7 Z" fill={v('--saison-bleu')} />
          <path className="pedale" d="M30 31 L34 47 M36 30 L50 32" stroke={v('--saison-bleu-fonce')} strokeWidth="3" strokeLinecap="round" />
        </svg>
      )}
      {type === 'voilier' && (
        <svg viewBox="0 0 70 70" width="70" height="70" className="flotte">
          <path d="M35 4 V52" stroke={v('--saison-bois')} strokeWidth="2" />
          <path d="M37 6 L62 48 H37 Z" fill={v('--saison-blanc')} stroke={v('--saison-gris-clair')} />
          <path d="M33 14 L12 48 H33 Z" fill={v('--saison-rouge')} />
          <path d="M6 52 H66 L58 62 H14 Z" fill={v('--saison-bleu-fonce')} />
        </svg>
      )}
    </div>
  )
}
