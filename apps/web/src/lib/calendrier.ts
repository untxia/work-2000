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
