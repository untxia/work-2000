/** Mise en forme des valeurs affichées (français). */

const dateHeure = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
const dateSeule = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short' })

export function formatDateHeure(iso: string): string {
  return dateHeure.format(new Date(iso))
}

export function formatDate(iso: string): string {
  return dateSeule.format(new Date(iso))
}

/** « 02/11/2026 08:00 → 06/11/2026 17:00 » */
export function formatPeriode(debut: string, fin: string): string {
  return `${formatDateHeure(debut)} → ${formatDateHeure(fin)}`
}

const jourMois = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' })
const heureSeule = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

/**
 * Période courte, pour une ligne de liste : « 06/10 07:00 → 10/10 09:00 ». L'année n'est écrite que si une des dates
 * n'est pas dans l'année en cours (« 06/10/2027 07:00 → … »).
 */
export function formatPeriodeCourte(debut: string, fin: string, maintenant = new Date()): string {
  const d = new Date(debut)
  const f = new Date(fin)
  const annee = maintenant.getFullYear()
  if (d.getFullYear() !== annee || f.getFullYear() !== annee) return formatPeriode(debut, fin)
  const court = (x: Date) => `${jourMois.format(x)} ${heureSeule.format(x)}`
  return `${court(d)} → ${court(f)}`
}

/** Convertit une saisie de formulaire en nombre entier, ou null si elle est vide. */
export function enEntier(saisie: string): number | null {
  const texte = saisie.trim()
  if (texte === '') return null
  const nombre = Number(texte)
  return Number.isInteger(nombre) ? nombre : null
}

/** Convertit une saisie vide en null (l'API distingue absent et vide). */
export function videEnNull(saisie: string): string | null {
  const texte = saisie.trim()
  return texte === '' ? null : texte
}

/** Valeur d'un champ datetime-local (« 2026-11-02T08:00 ») → ISO avec secondes, comme l'API. */
export function versIso(saisie: string): string {
  return saisie.length === 16 ? `${saisie}:00` : saisie
}
