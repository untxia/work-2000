import { parametresListe, requete, type ParametresListe } from './client'
import type { Affectation, Disponible, Mission, MissionSaisie, StatutAffectation, StatutMission } from './types'

export const listerMissions = (statut?: StatutMission, liste: ParametresListe = {}) =>
  requete<Mission[]>('/missions/', { params: { statut, ...parametresListe(liste) } })

export const obtenirMission = (id: number) => requete<Mission>(`/missions/${id}`)

export const creerMission = (saisie: MissionSaisie) => requete<Mission>('/missions/', { method: 'POST', body: saisie })

export const changerStatutMission = (id: number, statut: StatutMission) =>
  requete<Mission>(`/missions/${id}`, { method: 'PATCH', body: { statut } })

export const affectationsDeMission = (id: number) => requete<Affectation[]>(`/missions/${id}/affectations`)

export const interimairesDisponibles = (id: number) =>
  requete<Disponible[]>(`/missions/${id}/interimaires-disponibles`)

/** Créneau d'une proposition : sans `debut` et `fin`, c'est toute la période de la mission. */
export interface CreneauSaisie {
  debut?: string
  fin?: string
  pause_minutes?: number
  note?: string
}

/** Propose un intérimaire sur une mission (il reste à valider). */
export const proposerAffectation = (idMission: number, idInterimaire: number, creneau?: CreneauSaisie) =>
  requete<Affectation>(`/missions/${idMission}/affectations`, {
    method: 'POST',
    body: { id_interimaire: idInterimaire, origine: 'manuel', ...creneau },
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

/** L'agent prépare l'annonce de la mission ; les messages sont à valider dans Messages. */
export const preparerAnnonce = (idMission: number, nombre?: number) =>
  requete<{ ids_messages: number[]; nombre: number }>(`/missions/${idMission}/annonce`, {
    method: 'POST',
    body: nombre === undefined ? {} : { nombre },
  })

export interface ResultatAbsence {
  absente: Affectation
  /** Remplaçant proposé par l'agent, à valider ; absent s'il n'y a personne ou si le remplacement est refusé. */
  remplacement: Affectation | null
}

export const signalerAbsence = (idAffectation: number, motif: string | null, remplacer: boolean) =>
  requete<ResultatAbsence>(`/affectations/${idAffectation}/signaler-absence`, {
    method: 'POST',
    body: { motif, remplacer },
  })

/** Modifie une mission ; l'API refuse en entier si le planning ne le permet pas (409 avec la raison). */
export const modifierMission = (id: number, modification: Partial<Omit<MissionSaisie, 'id_entreprise'>>) =>
  requete<Mission>(`/missions/${id}`, { method: 'PATCH', body: modification })

export interface ResultatLotAffectations {
  validees: Affectation[]
  /** Propositions laissées telles quelles, avec la raison (déjà prise, postes pourvus…). */
  refusees: { id_affectation: number; raison: string }[]
}

/** Valide plusieurs propositions d'un clic ; chacune est jugée seule, avec la règle de la validation seule. */
export const validerAffectations = (ids: number[]) =>
  requete<ResultatLotAffectations>('/affectations/valider-lot', { method: 'POST', body: { ids } })
