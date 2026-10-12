import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, effacerJeton, enregistrerJeton, requete } from './client'

/** Exécute une requête censée échouer et renvoie l'erreur. */
async function echec(chemin: string, options?: Parameters<typeof requete>[1]): Promise<ApiError> {
  try {
    await requete(chemin, options)
  } catch (e) {
    return e as ApiError
  }
  throw new Error('La requête aurait dû échouer')
}

function reponse(statut: number, corps?: unknown): Response {
  return new Response(corps === undefined ? null : JSON.stringify(corps), { status: statut })
}

describe('requete', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    effacerJeton()
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('construit l\'URL avec les paramètres et ignore ceux qui sont absents', async () => {
    fetchMock.mockResolvedValue(reponse(200, []))
    await requete('/envois-profil/', { params: { statut: 'lu', limit: 20, vide: undefined } })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/envois-profil/?statut=lu&limit=20')
  })

  it('envoie la clé d\'accès en Bearer quand elle est enregistrée', async () => {
    enregistrerJeton('secret')
    fetchMock.mockResolvedValue(reponse(200, {}))
    await requete('/perimetres/')
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer secret')
  })

  it('envoie le corps en JSON', async () => {
    fetchMock.mockResolvedValue(reponse(201, { id: 1 }))
    await requete('/competences/', { method: 'POST', body: { nom: 'Caisse' } })
    const options = fetchMock.mock.calls[0][1]
    expect(options.method).toBe('POST')
    expect(options.body).toBe('{"nom":"Caisse"}')
    expect(options.headers['Content-Type']).toBe('application/json')
  })

  it('renvoie undefined pour une réponse 204', async () => {
    fetchMock.mockResolvedValue(reponse(204))
    await expect(requete('/perimetres/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('transforme le message de l\'API en ApiError', async () => {
    fetchMock.mockResolvedValue(reponse(409, { detail: 'Profil déjà envoyé à cette entreprise' }))
    const erreur = await echec('/envois-profil/', { method: 'POST', body: {} })
    expect(erreur).toBeInstanceOf(ApiError)
    expect(erreur.status).toBe(409)
    expect(erreur.detail).toBe('Profil déjà envoyé à cette entreprise')
  })

  it('résume les erreurs de validation par champ', async () => {
    fetchMock.mockResolvedValue(reponse(422, { detail: [{ msg: 'RIB invalide' }, { msg: 'Numéro invalide' }] }))
    const erreur = await echec('/interimaires/')
    expect(erreur.detail).toBe('RIB invalide ; Numéro invalide')
  })

  it('signale une API injoignable', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const erreur = await echec('/perimetres/')
    expect(erreur.status).toBe(0)
    expect(erreur.detail).toContain('injoignable')
  })
})

describe('jeton de connexion', () => {
  it('n\'envoie aucun en-tête d\'autorisation une fois déconnecté', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reponse(200, []))
    vi.stubGlobal('fetch', fetchMock)
    enregistrerJeton('abc')
    effacerJeton()
    await requete('/perimetres/')
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined()
    vi.unstubAllGlobals()
  })
})
