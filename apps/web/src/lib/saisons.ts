/**
 * Décor de l'en-tête qui change avec le calendrier : nouvelle année, Pâques, printemps, vacances d'été, rentrée, octobre
 * rose, Movember, Noël… Une seule table (`SAISONS`) ; `saisonDu(date)` choisit celle du jour.
 *
 * Chaque saison a un message court, des glyphes (emojis : pas de couleur à coder, elles viennent de la police) et un
 * mouvement (comment ils bougent, voir styles/saison.css). Pâques est calculé (il bouge d'une année à l'autre) et
 * l'emporte sur le mois pendant la semaine qui le précède et le lundi qui le suit.
 * Pour ajouter une fête : une entrée dans `SAISONS` et une règle dans `saisonDu`.
 */

export type Mouvement = 'tomber' | 'monter' | 'flotter' | 'scintiller' | 'vague'

export interface Saison {
  cle: string
  /** Message affiché dans l'en-tête ; `{annee}` est remplacé par l'année de la date. */
  message: string
  glyphes: string[]
  mouvement: Mouvement
}

export const SAISONS: Record<string, Saison> = {
  janvier: { cle: 'janvier', message: 'Bonne année {annee} !', glyphes: ['🎆', '✨', '🥂', '🎉', '⭐'], mouvement: 'monter' },
  fevrier: { cle: 'fevrier', message: 'Février : de l’amour dans l’air', glyphes: ['💘', '❤️', '🥞', '💌'], mouvement: 'monter' },
  mars: { cle: 'mars', message: 'Les beaux jours arrivent', glyphes: ['🌷', '🌱', '🐦', '🌼'], mouvement: 'flotter' },
  paques: { cle: 'paques', message: 'Joyeuses Pâques !', glyphes: ['🐣', '🥚', '🐰', '🌷', '🍫'], mouvement: 'flotter' },
  avril: { cle: 'avril', message: 'C’est le printemps', glyphes: ['🌸', '🦋', '🌼', '🐝'], mouvement: 'tomber' },
  mai: { cle: 'mai', message: 'Le beau temps est là, tout le monde dehors', glyphes: ['☀️', '🚲', '🌳', '🧺', '🦋'], mouvement: 'flotter' },
  juin: { cle: 'juin', message: 'La fin de l’école approche, l’été arrive', glyphes: ['🎓', '🎒', '🌞', '🍦', '🕶️'], mouvement: 'flotter' },
  juillet: { cle: 'juillet', message: 'Les vacances : plage et soleil', glyphes: ['🏖️', '🌊', '⛱️', '🍉', '🐚'], mouvement: 'vague' },
  aout: { cle: 'aout', message: 'La mer, la montagne : profitez-en', glyphes: ['🏔️', '🌊', '⛵', '🥾', '🌅'], mouvement: 'vague' },
  septembre: { cle: 'septembre', message: 'C’est la rentrée', glyphes: ['🎒', '✏️', '📚', '🍂', '🍁'], mouvement: 'tomber' },
  octobre: { cle: 'octobre', message: 'Octobre rose', glyphes: ['🎀', '💗', '🌸', '🎗️'], mouvement: 'scintiller' },
  novembre: { cle: 'novembre', message: 'Movember', glyphes: ['🥸', '💙', '🧔', '🎗️'], mouvement: 'scintiller' },
  decembre: { cle: 'decembre', message: 'Joyeux Noël !', glyphes: ['❄️', '🎄', '⭐', '🎁', '⛄'], mouvement: 'tomber' },
}

const MOIS = [
  'janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre',
]

/** Dimanche de Pâques d'une année (algorithme de Meeus, calendrier grégorien). */
export function paques(annee: number): Date {
  const a = annee % 19
  const b = Math.floor(annee / 100)
  const c = annee % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mois = Math.floor((h + l - 7 * m + 114) / 31)
  const jour = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(annee, mois - 1, jour)
}

const JOUR = 24 * 3600 * 1000

/** La saison du jour : Pâques (une semaine avant, jusqu'au lundi), sinon celle du mois. */
export function saisonDu(date: Date): Saison {
  const debut = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const dimanche = paques(date.getFullYear()).getTime()
  if (debut >= dimanche - 7 * JOUR && debut <= dimanche + JOUR) return SAISONS.paques
  return SAISONS[MOIS[date.getMonth()]]
}

/** Le message de la saison, avec l'année remplie. */
export const messageDe = (saison: Saison, date: Date): string => saison.message.replace('{annee}', String(date.getFullYear()))

/** Choix de la personne : le décor du jour (`auto`), aucun, ou une saison précise (pour la voir). */
export type ChoixSaison = 'auto' | 'aucun' | keyof typeof SAISONS

/** Libellés du choix dans les Paramètres, dans l'ordre de l'année. */
export const LIBELLES_SAISON: Record<string, string> = {
  janvier: 'Janvier : bonne année',
  fevrier: 'Février : amour',
  mars: 'Mars : beaux jours',
  paques: 'Pâques',
  avril: 'Avril : printemps',
  mai: 'Mai : beau temps',
  juin: 'Juin : fin d’école',
  juillet: 'Juillet : plage',
  aout: 'Août : mer et montagne',
  septembre: 'Septembre : rentrée',
  octobre: 'Octobre rose',
  novembre: 'Movember',
  decembre: 'Décembre : Noël',
}
