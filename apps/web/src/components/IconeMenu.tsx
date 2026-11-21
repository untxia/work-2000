import type { ReactNode } from 'react'
import { useId } from 'react'

/**
 * Icônes du menu : petits objets colorés avec volume (dégradé, reflet, ombre portée), un par écran.
 * Dessinées sur une grille de 32. Décoratives : le libellé qui les suit porte le sens.
 *
 * Pour en ajouter une : une entrée dans DESSINS (le dégradé de fond est fourni par `fond`, de haut en bas).
 */

type Dessin = (fond: string) => ReactNode

const BLANC = '#ffffff'

const DESSINS: Record<string, { de: string; a: string; dessin: Dessin }> = {
  // Planning : un calendrier à anneaux
  '/planning': {
    de: '#9b82ff',
    a: '#4f46e5',
    dessin: (fond) => (
      <>
        <rect x="4" y="6" width="24" height="22" rx="5" fill={fond} />
        <path d="M4 11a5 5 0 0 1 5-5h14a5 5 0 0 1 5 5v3H4z" fill="#ff5a8a" />
        <rect x="10" y="3" width="3" height="7" rx="1.5" fill={BLANC} />
        <rect x="19" y="3" width="3" height="7" rx="1.5" fill={BLANC} />
        <g fill={BLANC} opacity=".92">
          <rect x="8.5" y="17" width="4.5" height="3.5" rx="1" />
          <rect x="14" y="17" width="4.5" height="3.5" rx="1" />
          <rect x="19.5" y="17" width="4.5" height="3.5" rx="1" />
          <rect x="8.5" y="22" width="4.5" height="3.5" rx="1" />
          <rect x="14" y="22" width="4.5" height="3.5" rx="1" />
        </g>
      </>
    ),
  },
  // Tableau de bord : trois barres sur un cadran
  '/tableau-de-bord': {
    de: '#ffd166',
    a: '#f08c00',
    dessin: (fond) => (
      <>
        <rect x="4" y="4" width="24" height="24" rx="6" fill={fond} />
        <g fill={BLANC}>
          <rect x="8.5" y="15" width="4" height="9" rx="1.5" />
          <rect x="14" y="10" width="4" height="14" rx="1.5" />
          <rect x="19.5" y="13" width="4" height="11" rx="1.5" />
        </g>
      </>
    ),
  },
  // À valider : un coche dans un disque vert
  '/a-valider': {
    de: '#6ee7a0',
    a: '#0f9d58',
    dessin: (fond) => (
      <>
        <circle cx="16" cy="16" r="12.5" fill={fond} />
        <path d="M9.5 16.5l4.5 4.5 8.5-9.5" fill="none" stroke={BLANC} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  // Messages : une bulle bleue
  '/messages': {
    de: '#5fd0ff',
    a: '#2563eb',
    dessin: (fond) => (
      <>
        <path d="M5 9a4.5 4.5 0 0 1 4.5-4.5h13A4.5 4.5 0 0 1 27 9v9a4.5 4.5 0 0 1-4.5 4.5H14L8.5 28v-5.5H9.5A4.5 4.5 0 0 1 5 18z" fill={fond} />
        <g fill={BLANC}>
          <circle cx="11" cy="13.5" r="1.8" />
          <circle cx="16" cy="13.5" r="1.8" />
          <circle cx="21" cy="13.5" r="1.8" />
        </g>
      </>
    ),
  },
  // Échéances : une horloge orange
  '/echeances': {
    de: '#ffd75e',
    a: '#f97316',
    dessin: (fond) => (
      <>
        <circle cx="16" cy="16" r="12.5" fill={fond} />
        <circle cx="16" cy="16" r="9" fill="none" stroke={BLANC} strokeOpacity=".5" strokeWidth="1.2" />
        <path d="M16 9.5V16l4.5 3" fill="none" stroke={BLANC} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  // Signalements : un panneau d'alerte rose
  '/signalements': {
    de: '#ff9bc0',
    a: '#be185d',
    dessin: (fond) => (
      <>
        <path d="M16 3.5 29.5 27.5h-27z" fill={fond} strokeLinejoin="round" />
        <path d="M16 12v7" fill="none" stroke={BLANC} strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="16" cy="23" r="1.7" fill={BLANC} />
      </>
    ),
  },
  // Veille de l'agent : un bouclier vert coché
  '/vigilance': {
    de: '#6ee7b7',
    a: '#047857',
    dessin: (fond) => (
      <>
        <path d="M16 3.5 27 7.5v8c0 7-4.8 11.6-11 13-6.2-1.4-11-6-11-13v-8z" fill={fond} />
        <path d="M11 16l3.5 3.5L21.5 12" fill="none" stroke={BLANC} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  // Missions : une mallette
  '/missions': {
    de: '#ffb27a',
    a: '#c2410c',
    dessin: (fond) => (
      <>
        <rect x="11" y="4.5" width="10" height="8" rx="3" fill="none" stroke="#7c2d12" strokeWidth="2.6" />
        <rect x="3" y="9.5" width="26" height="18" rx="4.5" fill={fond} />
        <rect x="3" y="16" width="26" height="2" fill="#7c2d12" opacity=".35" />
        <rect x="13.5" y="14.5" width="5" height="5" rx="1.5" fill="#ffe08a" />
      </>
    ),
  },
  // Intérimaires : deux silhouettes
  '/interimaires': {
    de: '#5eead4',
    a: '#0f766e',
    dessin: (fond) => (
      <>
        <circle cx="21.5" cy="10.5" r="4.2" fill={fond} opacity=".75" />
        <path d="M14 27c0-4.5 3.4-7.5 7.5-7.5S29 22.5 29 27z" fill={fond} opacity=".75" />
        <circle cx="12" cy="11.5" r="5" fill={fond} />
        <path d="M2.5 28c0-5.6 4.2-9 9.5-9s9.5 3.4 9.5 9z" fill={fond} />
      </>
    ),
  },
  // Candidats : une silhouette et un plus
  '/candidats': {
    de: '#c4b5fd',
    a: '#6d28d9',
    dessin: (fond) => (
      <>
        <circle cx="13" cy="10.5" r="5.2" fill={fond} />
        <path d="M2.5 28c0-5.8 4.6-9.4 10.5-9.4S23.5 22.2 23.5 28z" fill={fond} />
        <circle cx="24.5" cy="22.5" r="6.2" fill="#22c55e" />
        <path d="M24.5 19.3v6.4M21.3 22.5h6.4" stroke={BLANC} strokeWidth="2.4" strokeLinecap="round" />
      </>
    ),
  },
  // Entreprises : deux immeubles
  '/entreprises': {
    de: '#7cb8ff',
    a: '#1d4ed8',
    dessin: (fond) => (
      <>
        <rect x="5" y="4" width="14" height="24" rx="2.5" fill={fond} />
        <rect x="17" y="12" width="10" height="16" rx="2.5" fill={fond} opacity=".78" />
        <g fill={BLANC} opacity=".92">
          <rect x="8" y="8" width="3" height="3" rx=".8" /><rect x="13" y="8" width="3" height="3" rx=".8" />
          <rect x="8" y="14" width="3" height="3" rx=".8" /><rect x="13" y="14" width="3" height="3" rx=".8" />
          <rect x="8" y="20" width="3" height="3" rx=".8" /><rect x="13" y="20" width="3" height="3" rx=".8" />
          <rect x="20" y="16" width="3" height="3" rx=".8" /><rect x="20" y="22" width="3" height="3" rx=".8" />
        </g>
      </>
    ),
  },
  // Périmètres : une cible
  '/perimetres': {
    de: '#ff8fa3',
    a: '#be123c',
    dessin: (fond) => (
      <>
        <circle cx="16" cy="16" r="12.5" fill={fond} />
        <circle cx="16" cy="16" r="8.4" fill={BLANC} />
        <circle cx="16" cy="16" r="5.2" fill="#f43f5e" />
        <circle cx="16" cy="16" r="2" fill={BLANC} />
      </>
    ),
  },
  // Envois : un avion en papier
  '/envois': {
    de: '#67e8f9',
    a: '#0369a1',
    dessin: (fond) => (
      <>
        <path d="M3.5 15.5L28.5 4 21.5 28.5l-6-9z" fill={fond} />
        <path d="M28.5 4L15.5 19.5l-1.6 7 1.6-7z" fill="#ffffff" opacity=".4" />
        <path d="M3.5 15.5l12 4" stroke="#ffffff" strokeOpacity=".7" strokeWidth="1.2" />
      </>
    ),
  },
  // Conformité : un bouclier
  '/conformite': {
    de: '#5eead4',
    a: '#047857',
    dessin: (fond) => (
      <>
        <path d="M16 2.8l11 4v8.6c0 6.4-4.6 10.6-11 13.2C9.6 26 5 21.8 5 15.4V6.8z" fill={fond} />
        <path d="M10.5 15.5l4 4 7-8" fill="none" stroke={BLANC} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  // Utilisateurs : une clé
  '/utilisateurs': {
    de: '#fde68a',
    a: '#ca8a04',
    dessin: (fond) => (
      <>
        <rect x="14" y="14" width="15" height="4.6" rx="2.3" fill={fond} />
        <rect x="23" y="18" width="3.4" height="5" rx="1" fill={fond} />
        <rect x="18" y="18" width="3.4" height="3.4" rx="1" fill={fond} />
        <circle cx="10.5" cy="16" r="7.5" fill={fond} />
        <circle cx="10.5" cy="16" r="2.8" fill="#fff7d6" />
      </>
    ),
  },
  // Paramètres : un engrenage
  '/parametres': {
    de: '#e2e8f0',
    a: '#475569',
    dessin: (fond) => (
      <>
        <g fill={fond}>
          <rect x="13.8" y="2.5" width="4.4" height="6" rx="1.2" />
          <rect x="13.8" y="23.5" width="4.4" height="6" rx="1.2" />
          <rect x="2.5" y="13.8" width="6" height="4.4" rx="1.2" />
          <rect x="23.5" y="13.8" width="6" height="4.4" rx="1.2" />
          <rect x="13.8" y="2.5" width="4.4" height="6" rx="1.2" transform="rotate(45 16 16)" />
          <rect x="13.8" y="23.5" width="4.4" height="6" rx="1.2" transform="rotate(45 16 16)" />
          <rect x="2.5" y="13.8" width="6" height="4.4" rx="1.2" transform="rotate(45 16 16)" />
          <rect x="23.5" y="13.8" width="6" height="4.4" rx="1.2" transform="rotate(45 16 16)" />
          <circle cx="16" cy="16" r="9.6" />
        </g>
        <circle cx="16" cy="16" r="4.2" fill={BLANC} opacity=".95" />
      </>
    ),
  },
}

export const ICONES_DISPONIBLES = Object.keys(DESSINS)

/** Icône 3D d'un écran du menu (identifié par son adresse, ex. `/planning`). */
export function IconeMenu({ vers, taille = 26 }: { vers: string; taille?: number }) {
  const id = useId().replace(/:/g, '')
  const d = DESSINS[vers]
  if (!d) return null
  return (
    <svg className="icone-3d" viewBox="0 0 32 32" width={taille} height={taille} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={d.de} />
          <stop offset="1" stopColor={d.a} />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".55" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}o`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="1.6" stdDeviation="1.1" floodColor="#0b0820" floodOpacity=".35" />
        </filter>
      </defs>
      <g filter={`url(#${id}o)`}>{d.dessin(`url(#${id}f)`)}</g>
      {/* reflet : donne le volume */}
      <ellipse cx="13" cy="9" rx="9" ry="4.6" fill={`url(#${id}r)`} />
    </svg>
  )
}
