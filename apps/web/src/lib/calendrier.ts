/** Calculs de dates du calendrier de planning : semaines du lundi au dimanche, en heure locale. */

/** Minuit du lundi de la semaine qui contient `date`. */
export function lundiDe(date: Date): Date {
  const decalage = (date.getDay() + 6) % 7 // lundi = 0, dimanche = 6
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - decalage)
}

/** Minuit du jour situé `nombre` jours après `date` (sûr au changement d'heure). */
export function ajouterJours(date: Date, nombre: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + nombre)
}

/** Même date et même heure, `jours` jours plus tard (ou plus tôt) : « 2026-11-02T08:00:00 » → « 2026-11-04T08:00:00 ». */
export function decalerIso(iso: string, jours: number): string {
  const d = new Date(iso)
  return versIsoLocal(new Date(d.getFullYear(), d.getMonth(), d.getDate() + jours, d.getHours(), d.getMinutes(), d.getSeconds()))
}

export function joursDeLaSemaine(lundi: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i))
}

const deux = (n: number) => String(n).padStart(2, '0')

/** « 2026-11-02T00:00:00 » : date locale sans fuseau, comme l'API la lit et la renvoie. */
export function versIsoLocal(date: Date): string {
  const jour = `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}`
  return `${jour}T${deux(date.getHours())}:${deux(date.getMinutes())}:${deux(date.getSeconds())}`
}

/** Vrai si [debut, fin[ (dates ISO locales) recouvre une partie de la journée de `jour`. */
export function couvreJour(debut: string, fin: string, jour: Date): boolean {
  return new Date(debut) < ajouterJours(jour, 1) && new Date(fin) > jour
}

/** Minuit du premier jour du mois qui contient `date`. */
export function debutDuMois(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

/** Premier jour du mois situé `nombre` mois après celui de `date` (négatif : avant). */
export function ajouterMois(date: Date, nombre: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + nombre, 1)
}

/** Tous les jours du mois dont `debut` est le premier jour. */
export function joursDuMois(debut: Date): Date[] {
  const nombre = ajouterMois(debut, 1).getTime() - debut.getTime()
  const jours = Math.round(nombre / (24 * 60 * 60 * 1000))
  return Array.from({ length: jours }, (_, i) => ajouterJours(debut, i))
}

export function memeJour(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

const deuxChiffres = (n: number) => String(n).padStart(2, '0')
const heureCourte = (d: Date) => `${deuxChiffres(d.getHours())}:${deuxChiffres(d.getMinutes())}`

/**
 * Ce qu'on écrit pour l'horaire d'un créneau [debut, fin[ sur la journée `jour` :
 * - « 08:00 – 17:00 » quand le créneau commence et finit ce jour-là ;
 * - « dès 08:00 » le premier jour d'un créneau de plusieurs jours, « jusqu'à 17:00 » le dernier ;
 * - « toute la journée » les jours du milieu (et si le créneau couvre la journée entière).
 */
export function horaireDuJour(debut: string, fin: string, jour: Date): string {
  const minuit = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate())
  const lendemain = ajouterJours(minuit, 1)
  const d = new Date(debut)
  const f = new Date(fin)
  const commenceCeJour = d >= minuit
  const finitCeJour = f <= lendemain
  if (commenceCeJour && finitCeJour) return `${heureCourte(d)} – ${heureCourte(f)}`
  if (commenceCeJour) return `dès ${heureCourte(d)}`
  if (finitCeJour) return `jusqu'à ${heureCourte(f)}`
  return 'toute la journée'
}

/**
 * Numéro de semaine ISO 8601 (la semaine 1 est celle qui contient le premier jeudi de l'année ; la semaine
 * commence le lundi). Peut appartenir à l'année précédente ou suivante pour les premiers et derniers jours.
 */
export function numeroSemaine(date: Date): number {
  const jour = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const numeroJour = jour.getUTCDay() || 7 // lundi = 1 … dimanche = 7
  jour.setUTCDate(jour.getUTCDate() + 4 - numeroJour) // le jeudi de la même semaine
  const debutAnnee = new Date(Date.UTC(jour.getUTCFullYear(), 0, 1))
  return Math.ceil(((jour.getTime() - debutAnnee.getTime()) / 86_400_000 + 1) / 7)
}
