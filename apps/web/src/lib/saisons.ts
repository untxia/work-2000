/**
 * Décor de l'en-tête qui change avec le calendrier : nouvelle année, Pâques, printemps, vacances d'été, rentrée, octobre
 * rose, Movember, Noël… Une seule table (`SAISONS`) ; `saisonDu(date)` choisit celle du jour.
 *
 * Chaque saison a le texte de sa banderole (tirée par un avion, ou par le traîneau en décembre) et un emblème ; la scène
 * illustrée qui va avec (passants, véhicules, météo) est dans components/saison/Scenes.tsx. Pâques est calculé (il bouge
 * d'une année à l'autre) et l'emporte sur le mois pendant la semaine qui le précède et le lundi qui le suit.
 * Pour ajouter une fête : une entrée ici, une scène dans Scenes.tsx, et une règle dans `saisonDu`.
 */

import type { Embleme } from '../components/saison/Vehicules'

const MOIS = [
  'janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre',
] as const

export type CleSaison = (typeof MOIS)[number] | 'paques'

export interface Saison {
  cle: CleSaison
  /** Texte de la banderole ; `{annee}` est remplacé par l'année de la date. */
  banderole: string
  embleme?: Embleme
}

export const SAISONS: Record<CleSaison, Saison> = {
  janvier: { cle: 'janvier', banderole: 'Bonne année {annee} ! Tous nos meilleurs vœux', embleme: 'etoile' },
  fevrier: { cle: 'fevrier', banderole: 'Février : la Chandeleur et la Saint-Valentin', embleme: 'coeur' },
  mars: { cle: 'mars', banderole: 'Le printemps arrive le 20 mars' },
  paques: { cle: 'paques', banderole: 'Joyeuses fêtes de Pâques !' },
  avril: { cle: 'avril', banderole: 'En avril, ne te découvre pas d’un fil' },
  mai: { cle: 'mai', banderole: '1er mai : du muguet et du beau temps', embleme: 'soleil' },
  juin: { cle: 'juin', banderole: 'Fin de l’année scolaire : bientôt les vacances !', embleme: 'soleil' },
  juillet: { cle: 'juillet', banderole: 'Bonnes vacances ! Plage, soleil et baignade', embleme: 'soleil' },
  aout: { cle: 'aout', banderole: 'Mer ou montagne : bel été à tous !', embleme: 'soleil' },
  septembre: { cle: 'septembre', banderole: 'C’est la rentrée ! Bon courage à tous' },
  octobre: { cle: 'octobre', banderole: 'Octobre rose : ensemble contre le cancer du sein', embleme: 'ruban-rose' },
  novembre: { cle: 'novembre', banderole: 'Movember : agissons pour la santé des hommes', embleme: 'moustache' },
  decembre: { cle: 'decembre', banderole: 'Joyeux Noël et bonnes fêtes de fin d’année !', embleme: 'sapin' },
}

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

/** Le texte de la banderole, avec l'année remplie. */
export const banderoleDe = (saison: Saison, date: Date): string =>
  saison.banderole.replace('{annee}', String(date.getFullYear()))

/** Choix de la personne : le décor du jour (`auto`), aucun, ou une saison précise (pour la voir). */
export type ChoixSaison = 'auto' | 'aucun' | CleSaison

/** Libellés du choix dans les Paramètres, dans l'ordre de l'année. */
export const LIBELLES_SAISON: Record<CleSaison, string> = {
  janvier: 'Janvier : bonne année',
  fevrier: 'Février : Chandeleur et Saint-Valentin',
  mars: 'Mars : arrivée du printemps',
  paques: 'Pâques',
  avril: 'Avril : giboulées',
  mai: 'Mai : muguet et beau temps',
  juin: 'Juin : fin de l’école',
  juillet: 'Juillet : plage',
  aout: 'Août : mer et montagne',
  septembre: 'Septembre : rentrée',
  octobre: 'Octobre rose',
  novembre: 'Movember',
  decembre: 'Décembre : Noël',
}
