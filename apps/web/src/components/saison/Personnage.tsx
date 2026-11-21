import type { CSSProperties } from 'react'

/** Ce qu'un passant porte ou tient : de quoi reconnaître le mois d'un coup d'œil. */
export type Accessoire =
  | 'moustache'
  | 'ruban-rose'
  | 'bonnet-noel'
  | 'chapeau-fete'
  | 'cartable'
  | 'sac-a-dos'
  | 'parapluie'
  | 'cadeau'
  | 'echarpe'
  | 'lunettes'
  | 'ballon-coeur'
  | 'ballon-rose'
  | 'planche'
  | 'panier'
  | 'toque'
  | 'muguet'
  | 'casquette'

export interface Tenue {
  peau?: 1 | 2 | 3
  cheveux?: 'fonce' | 'clair'
  /** Variable de couleur du haut et du bas (ex. `--saison-bleu`). */
  haut: string
  bas?: string
  accessoires?: Accessoire[]
  /** Un enfant est plus petit. */
  enfant?: boolean
}

const v = (nom: string) => `var(${nom})`

/**
 * Un passant dessiné (silhouette de face, jambes et bras qui balancent : voir `.jambe` et `.bras` dans
 * styles/saison.css). Décoratif ; la marche elle-même (traversée de l'en-tête) est portée par `<Passant>`.
 */
export function Personnage({ peau = 1, cheveux = 'fonce', haut, bas = '--saison-bleu-fonce', accessoires = [] }: Tenue) {
  const a = new Set(accessoires)
  const teint = v(`--saison-peau-${peau}`)
  const chevelure = v(cheveux === 'fonce' ? '--saison-cheveux' : '--saison-cheveux-clair')
  return (
    <svg className="personnage" viewBox="0 0 44 88" width="44" height="88">
      {a.has('ballon-coeur') && (
        <g className="ballon">
          <path d="M37 40 C36 30 39 20 38 12" stroke={v('--saison-gris')} strokeWidth="0.8" fill="none" />
          <path d="M38 13 C33 9 32 2 37 1 C39 0.5 40 2 40 3 C40 2 41 0.5 43 1 C48 2 47 9 42 13 L40 15 Z" fill={v('--saison-rouge')} />
        </g>
      )}
      {a.has('ballon-rose') && (
        <g className="ballon">
          <path d="M37 40 C36 30 39 22 38 15" stroke={v('--saison-gris')} strokeWidth="0.8" fill="none" />
          <ellipse cx="38" cy="8" rx="5.5" ry="7" fill={v('--saison-rose')} />
        </g>
      )}
      <g className="corps-perso">
        {(a.has('cartable') || a.has('sac-a-dos')) && (
          <rect x="6" y="30" width="9" height={a.has('sac-a-dos') ? 20 : 15} rx="2.5" fill={v(a.has('sac-a-dos') ? '--saison-orange' : '--saison-rouge')} />
        )}
        <g className="jambe jambe-arriere">
          <rect x="16" y="52" width="5.5" height="30" rx="2.6" fill={v(bas)} />
          <rect x="15" y="80" width="8" height="4" rx="2" fill={v('--saison-noir')} />
        </g>
        <g className="bras bras-arriere">
          <rect x="11" y="32" width="4.5" height="20" rx="2.2" fill={v(haut)} />
          <circle cx="13.2" cy="52" r="2.6" fill={teint} />
        </g>
        <g className="jambe jambe-avant">
          <rect x="22.5" y="52" width="5.5" height="30" rx="2.6" fill={v(bas)} />
          <rect x="21.5" y="80" width="8" height="4" rx="2" fill={v('--saison-noir')} />
        </g>
        <rect x="14" y="29" width="16" height="27" rx="6" fill={v(haut)} />
        {a.has('ruban-rose') && (
          <path d="M24 34 c-2 -3 2 -5 2 -1 c0 -4 4 -2 2 1 l-2 4 z M24.5 37 l-1.5 4 M27.5 37 l1.5 4" fill={v('--saison-rose')} stroke={v('--saison-rose')} strokeWidth="1.2" />
        )}
        {a.has('echarpe') && <rect x="14" y="27" width="16" height="5" rx="2.5" fill={v('--saison-rouge')} />}
        <rect x="19" y="24" width="6" height="6" fill={teint} />
        <circle cx="22" cy="17" r="8.5" fill={teint} />
        <path d="M13.5 16 C13 7 31 6 30.5 16 C29 11 16 11 13.5 16 Z" fill={chevelure} />
        <circle cx="19" cy="17" r="0.9" fill={v('--saison-noir')} />
        <circle cx="25" cy="17" r="0.9" fill={v('--saison-noir')} />
        {a.has('lunettes') && <path d="M16.5 15.5 h5 v3 h-5 z M22.5 15.5 h5 v3 h-5 z M21.5 16.5 h1" fill={v('--saison-noir')} stroke={v('--saison-noir')} strokeWidth="0.6" />}
        {a.has('moustache') ? (
          <path
            className="moustache"
            d="M22 19.6 C19.6 17.4 15 17.6 12.6 20.6 C11.4 22 10 21.6 9.6 20 C9.4 23.8 13 25.4 16.6 24 C19 23 20.8 22 22 21.6 C23.2 22 25 23 27.4 24 C31 25.4 34.6 23.8 34.4 20 C34 21.6 32.6 22 31.4 20.6 C29 17.6 24.4 17.4 22 19.6 Z"
            fill={v('--saison-moustache')}
          />
        ) : (
          <path d="M19.5 21.5 q2.5 2 5 0" stroke={v('--saison-noir')} strokeWidth="0.8" fill="none" />
        )}
        {a.has('bonnet-noel') && (
          <g>
            <path d="M13 11 C15 1 27 -2 33 6 L31 12 C27 8 19 8 13 11 Z" fill={v('--saison-rouge')} />
            <rect x="12" y="9.5" width="20" height="4" rx="2" fill={v('--saison-blanc')} />
            <circle cx="33.5" cy="6" r="2.4" fill={v('--saison-blanc')} />
          </g>
        )}
        {a.has('chapeau-fete') && <path d="M17 10 L22 -1 L27 10 Z" fill={v('--saison-or')} stroke={v('--saison-violet')} strokeWidth="1" />}
        {a.has('casquette') && <path d="M13.5 12 C14 5 30 5 30.5 12 Z M28 11 h8 v2 h-8 z" fill={v('--saison-bleu')} />}
        {a.has('toque') && (
          <g>
            <path d="M11 8 L22 3 L33 8 L22 12 Z" fill={v('--saison-noir')} />
            <path d="M32 8 v6" stroke={v('--saison-or')} strokeWidth="1" />
          </g>
        )}
        <g className="bras bras-avant">
          <rect x="28.5" y="32" width="4.5" height="20" rx="2.2" fill={v(haut)} />
          <circle cx="30.7" cy="52" r="2.6" fill={teint} />
          {a.has('cadeau') && (
            <g>
              <rect x="27" y="47" width="11" height="10" rx="1" fill={v('--saison-vert')} />
              <path d="M32.5 47 v10 M27 52 h11" stroke={v('--saison-or')} strokeWidth="1.4" />
            </g>
          )}
          {a.has('panier') && (
            <g>
              <path d="M27 50 q5 -7 10 0" stroke={v('--saison-bois')} strokeWidth="1.2" fill="none" />
              <path d="M26 50 h12 l-2 7 h-8 z" fill={v('--saison-bois')} />
            </g>
          )}
          {a.has('muguet') && (
            <g>
              <path d="M31 52 C31 46 33 42 34 38" stroke={v('--saison-vert')} strokeWidth="1" fill="none" />
              <circle cx="34.5" cy="40" r="1.3" fill={v('--saison-blanc')} />
              <circle cx="33.6" cy="43" r="1.3" fill={v('--saison-blanc')} />
              <circle cx="32.6" cy="46" r="1.3" fill={v('--saison-blanc')} />
            </g>
          )}
          {a.has('parapluie') && (
            <g>
              <path d="M31 52 V8" stroke={v('--saison-gris')} strokeWidth="1.2" />
              <path d="M14 10 C16 -2 46 -2 48 10 Z" fill={v('--saison-bleu')} />
            </g>
          )}
          {a.has('planche') && <rect x="33" y="20" width="7" height="44" rx="3.5" fill={v('--saison-orange')} stroke={v('--saison-blanc')} strokeWidth="1" />}
        </g>
      </g>
    </svg>
  )
}

/** Un passant qui traverse l'en-tête, de gauche à droite (ou l'inverse), à son rythme. */
export function Passant({ duree, delai, sens = 'droite', ...tenue }: Tenue & { duree: number; delai: number; sens?: 'droite' | 'gauche' }) {
  const style = { '--duree': `${duree}s`, '--delai': `${-delai}s` } as CSSProperties
  return (
    <div className={`passant ${sens}${tenue.enfant ? ' enfant' : ''}`} style={style}>
      <Personnage {...tenue} />
    </div>
  )
}
