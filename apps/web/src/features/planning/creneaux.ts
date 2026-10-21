import { ajouterJours, joursDeLaSemaine, lundiDe, versIsoLocal } from '../../lib/calendrier'

/** Initiales des jours, du lundi au dimanche, pour « Répéter le créneau ». */
export const LETTRES_JOURS = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'] as const

const MINUTES_PAR_JOUR = 24 * 60

/** « 08:30 » → 510 ; `null` si ce n'est pas une heure valide. */
export function heureEnMinutes(heure: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(heure)
  if (!m) return null
  const heures = Number(m[1])
  const minutes = Number(m[2])
  return heures < 24 && minutes < 60 ? heures * 60 + minutes : null
}

/**
 * Durée travaillée d'un créneau en minutes : de `debut` à `fin` moins la pause. Une fin qui n'est pas après le début
 * est le lendemain (travail de nuit : 22:00 → 06:00 fait 8 h). `null` si une heure est invalide ou si la pause
 * n'est pas plus courte que le créneau.
 */
export function dureeMinutes(debut: string, fin: string, pause: number): number | null {
  const d = heureEnMinutes(debut)
  const f = heureEnMinutes(fin)
  if (d === null || f === null || !Number.isFinite(pause) || pause < 0) return null
  const longueur = f > d ? f - d : f + MINUTES_PAR_JOUR - d
  return pause < longueur ? longueur - pause : null
}

/** 720 → « 12 h » ; 450 → « 7 h 30 » ; 45 → « 45 min ». */
export function formaterDuree(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`
}

/** Début et fin du créneau d'un jour, en dates ISO locales ; la fin est le lendemain si elle n'est pas après le début. */
export function bornesDuCreneau(jour: Date, debut: string, fin: string): { debut: string; fin: string } {
  const d = heureEnMinutes(debut) ?? 0
  const f = heureEnMinutes(fin) ?? 0
  const instant = (j: Date, minutes: number) =>
    versIsoLocal(new Date(j.getFullYear(), j.getMonth(), j.getDate(), Math.floor(minutes / 60), minutes % 60))
  return { debut: instant(jour, d), fin: instant(f > d ? jour : ajouterJours(jour, 1), f) }
}

/** Les sept jours (lundi → dimanche) de la semaine qui contient `jour`. */
export const semaineDe = (jour: Date): Date[] => joursDeLaSemaine(lundiDe(jour))

/** Période d'une absence : la ou les journées entières, ou de telle heure à telle heure. */
export function bornesAbsence(
  du: Date,
  au: Date,
  journeeEntiere: boolean,
  heureDebut: string,
  heureFin: string,
): { debut: string; fin: string } {
  if (journeeEntiere) return { debut: versIsoLocal(du), fin: versIsoLocal(ajouterJours(au, 1)) }
  const d = heureEnMinutes(heureDebut) ?? 0
  const f = heureEnMinutes(heureFin) ?? 0
  const instant = (j: Date, minutes: number) =>
    versIsoLocal(new Date(j.getFullYear(), j.getMonth(), j.getDate(), Math.floor(minutes / 60), minutes % 60))
  return { debut: instant(du, d), fin: instant(au, f) }
}
