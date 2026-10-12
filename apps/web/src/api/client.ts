/** Client HTTP de l'API Work 2000 : un seul endroit pour l'adresse, la clé et les erreurs. */

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'
const CLE_STOCKAGE = 'work2000.cleApi'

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

export function lireCleApi(): string | null {
  try {
    return sessionStorage.getItem(CLE_STOCKAGE)
  } catch {
    return null
  }
}

export function enregistrerCleApi(cle: string): void {
  try {
    sessionStorage.setItem(CLE_STOCKAGE, cle)
  } catch {
    // stockage indisponible (navigation privée stricte) : la clé sera redemandée
  }
}

type Parametres = Record<string, string | number | boolean | undefined>

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  params?: Parametres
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
  if (statut === 401) return "Clé d'accès invalide ou absente"
  return `Erreur ${statut}`
}

export async function requete<T>(chemin: string, { method = 'GET', body, params }: Options = {}): Promise<T> {
  const entetes: Record<string, string> = {}
  if (body !== undefined) entetes['Content-Type'] = 'application/json'
  const cle = lireCleApi()
  if (cle) entetes.Authorization = `Bearer ${cle}`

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
