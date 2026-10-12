import { requete } from './client'
import type { Affectation, Disponible, Mission, MissionSaisie, StatutAffectation, StatutMission } from './types'

export const listerMissions = (statut?: StatutMission) =>
  requete<Mission[]>('/missions/', { params: { statut, limit: 100 } })

export const obtenirMission = (id: number) => requete<Mission>(`/missions/${id}`)

export const creerMission = (saisie: MissionSaisie) => requete<Mission>('/missions/', { method: 'POST', body: saisie })

export const changerStatutMission = (id: number, statut: StatutMission) =>
  requete<Mission>(`/missions/${id}`, { method: 'PATCH', body: { statut } })

export const affectationsDeMission = (id: number) => requete<Affectation[]>(`/missions/${id}/affectations`)

export const interimairesDisponibles = (id: number) =>
  requete<Disponible[]>(`/missions/${id}/interimaires-disponibles`)

export const proposerAffectation = (idMission: number, idInterimaire: number) =>
  requete<Affectation>(`/missions/${idMission}/affectations`, {
    method: 'POST',
    body: { id_interimaire: idInterimaire, origine: 'manuel' },
  })

export const proposerAutomatiquement = (idMission: number, nombre?: number) =>
  requete<Affectation[]>(`/missions/${idMission}/propositions-automatiques`, {
    method: 'POST',
    body: nombre === undefined ? {} : { nombre },
  })

export const listerAffectations = (statut: StatutAffectation) =>
  requete<Affectation[]>('/affectations/', { params: { statut } })

export const validerAffectation = (id: number) =>
  requete<Affectation>(`/affectations/${id}/valider`, { method: 'POST' })

export const annulerAffectation = (id: number) =>
  requete<Affectation>(`/affectations/${id}/annuler`, { method: 'POST' })
