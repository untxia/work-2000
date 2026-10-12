import { requete } from './client'
import type { CandidatClasse, Perimetre, PerimetreSaisie } from './types'

export const listerPerimetres = () => requete<Perimetre[]>('/perimetres/', { params: { limit: 100 } })

export const obtenirPerimetre = (id: number) => requete<Perimetre>(`/perimetres/${id}`)

export const creerPerimetre = (saisie: PerimetreSaisie) =>
  requete<Perimetre>('/perimetres/', { method: 'POST', body: saisie })

export const modifierPerimetre = (id: number, saisie: PerimetreSaisie) =>
  requete<Perimetre>(`/perimetres/${id}`, { method: 'PATCH', body: saisie })

export const supprimerPerimetre = (id: number) => requete<void>(`/perimetres/${id}`, { method: 'DELETE' })

export const ajouterCompetence = (id: number, idCompetence: number, obligatoire: boolean) =>
  requete<void>(`/perimetres/${id}/competences`, {
    method: 'POST',
    body: { id_competence: idCompetence, obligatoire },
  })

export const retirerCompetence = (id: number, idCompetence: number) =>
  requete<void>(`/perimetres/${id}/competences/${idCompetence}`, { method: 'DELETE' })

export const candidatsClasses = (id: number, seuil: number, limite: number) =>
  requete<CandidatClasse[]>(`/perimetres/${id}/candidats-match`, { params: { seuil, limite } })

export const actualiserScores = (id: number) =>
  requete<{ nombre_matchings: number }>(`/perimetres/${id}/actualiser-scores`, { method: 'POST' })
