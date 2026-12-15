/** Client HTTP de l'API Vyra : un seul endroit pour l'adresse, le jeton de connexion et les erreurs. */

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'
const CLE_JETON = 'work2000.jeton'

/** Erreur renvoyée par l'API : `detail` est le message en français destiné à l'utilisateur. */
export class ApiError extends Error {
  readonly status: number
  readonly detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

export function lireJeton(): string | null {
  try {
    return sessionStorage.getItem(CLE_JETON)
  } catch {
    return null
  }
}

/** Le jeton ne vit que le temps de l'onglet : fermer l'onglet déconnecte. */
export function enregistrerJeton(jeton: string): void {
  try {
    sessionStorage.setItem(CLE_JETON, jeton)
  } catch {
    // stockage indisponible (navigation privée stricte) : la connexion sera redemandée
  }
}

export function effacerJeton(): void {
  try {
    sessionStorage.removeItem(CLE_JETON)
  } catch {
    // rien à effacer
  }
}

type Parametres = Record<string, string | number | boolean | undefined>

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  params?: Parametres
  /** Jeton à utiliser à la place de celui de la connexion (le portail d'une entreprise a son propre lien). */
  jeton?: string
}

function construireUrl(chemin: string, params?: Parametres): string {
  const url = new URL(BASE_URL + chemin, window.location.origin)
  for (const [nom, valeur] of Object.entries(params ?? {})) {
    if (valeur !== undefined) url.searchParams.set(nom, String(valeur))
  }
  return url.pathname + url.search
}

/** Extrait un message lisible d'une réponse d'erreur (FastAPI : `detail` texte ou liste de champs). */
function messageErreur(corps: unknown, statut: number): string {
  const detail = (corps as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(' ; ') || 'Données invalides'
  }
  if (statut === 401) return 'Connexion requise'
  return `Erreur ${statut}`
}

export async function requete<T>(chemin: string, { method = 'GET', body, params, jeton: jetonImpose }: Options = {}): Promise<T> {
  const entetes: Record<string, string> = {}
  if (body !== undefined) entetes['Content-Type'] = 'application/json'
  const jeton = jetonImpose ?? lireJeton()
  if (jeton) entetes.Authorization = `Bearer ${jeton}`

  let reponse: Response
  try {
    reponse = await fetch(construireUrl(chemin, params), {
      method,
      headers: entetes,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, "L'API est injoignable. Vérifiez qu'elle est démarrée.")
  }

  if (reponse.status === 204) return undefined as T
  const corps: unknown = await reponse.json().catch(() => null)
  if (!reponse.ok) throw new ApiError(reponse.status, messageErreur(corps, reponse.status))
  return corps as T
}

/**
 * Télécharge un fichier protégé : la requête porte le jeton de connexion (un simple lien ne le pourrait pas), puis le
 * navigateur propose d'enregistrer le fichier. Le fichier n'est jamais affiché dans la page.
 */
export async function telecharger(chemin: string, nomParDefaut: string): Promise<void> {
  const entetes: Record<string, string> = {}
  const jeton = lireJeton()
  if (jeton) entetes.Authorization = `Bearer ${jeton}`
  let reponse: Response
  try {
    reponse = await fetch(construireUrl(chemin), { headers: entetes })
  } catch {
    throw new ApiError(0, "L'API est injoignable. Vérifiez qu'elle est démarrée.")
  }
  if (!reponse.ok) {
    const corps: unknown = await reponse.json().catch(() => null)
    throw new ApiError(reponse.status, messageErreur(corps, reponse.status))
  }
  const disposition = reponse.headers.get('Content-Disposition') ?? ''
  const nomUtf8 = /filename\*=UTF-8''([^;]+)/.exec(disposition)?.[1]
  const nomRecu = nomUtf8 ? decodeURIComponent(nomUtf8) : /filename="([^"]+)"/.exec(disposition)?.[1]
  const adresse = URL.createObjectURL(await reponse.blob())
  const lien = document.createElement('a')
  lien.href = adresse
  lien.download = nomRecu ?? nomParDefaut
  lien.click()
  // libérée un peu plus tard : certains navigateurs lisent l'adresse après le clic
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000)
}

/** Paramètres communs des listes : recherche texte et page demandée (`limit` par défaut : 100, le maximum de l'API). */
export interface ParametresListe {
  recherche?: string
  skip?: number
  limit?: number
}

/** Vide devient « pas de recherche » : l'API ne reçoit jamais `recherche=`. */
export function parametresListe({ recherche, skip, limit = 100 }: ParametresListe): Parametres {
  return { recherche: recherche?.trim() || undefined, skip, limit }
}
