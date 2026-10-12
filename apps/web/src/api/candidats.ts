import { parametresListe, requete, type ParametresListe } from './client'
import type { Candidat, CandidatSaisie, Interdiction } from './types'

export const listerCandidats = (liste: ParametresListe = {}) =>
  requete<Candidat[]>('/candidats/', { params: parametresListe(liste) })

export const obtenirCandidat = (id: number) => requete<Candidat>(`/candidats/${id}`)

export const creerCandidat = (saisie: CandidatSaisie) =>
  requete<Candidat>('/candidats/', { method: 'POST', body: saisie })

/** Modification partielle : seuls les champs fournis changent (l'email n'est pas modifiable). */
export const modifierCandidat = (id: number, modification: Partial<Omit<CandidatSaisie, 'email'>>) =>
  requete<Candidat>(`/candidats/${id}`, { method: 'PATCH', body: modification })

/** Suppression logique : les données personnelles sont anonymisées. */
export const supprimerCandidat = (id: number) => requete<void>(`/candidats/${id}`, { method: 'DELETE' })

export const ajouterCompetenceCandidat = (id: number, idCompetence: number) =>
  requete<void>(`/candidats/${id}/competences/${idCompetence}`, { method: 'POST' })

export const retirerCompetenceCandidat = (id: number, idCompetence: number) =>
  requete<void>(`/candidats/${id}/competences/${idCompetence}`, { method: 'DELETE' })

export const listerInterdictions = (id: number) => requete<Interdiction[]>(`/candidats/${id}/interdictions`)

export const ajouterInterdiction = (id: number, idEntreprise: number, raison: string | null) =>
  requete<Interdiction>(`/candidats/${id}/interdictions`, {
    method: 'POST',
    body: { id_entreprise: idEntreprise, raison },
  })

export const retirerInterdiction = (id: number, idInterdiction: number) =>
  requete<void>(`/candidats/${id}/interdictions/${idInterdiction}`, { method: 'DELETE' })
