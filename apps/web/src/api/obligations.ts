import { requete } from './client'

export type StatutObligation = 'a_faire' | 'valide' | 'transmis' | 'annule'
export type DelaiObligation = 'traite' | 'en_retard' | 'bientot' | 'dans_les_delais'

export interface Obligation {
  id_obligation: number
  id_affectation: number
  id_mission: number
  type_obligation: 'dpae' | 'contrat_mission' | 'contrat_mise_a_disposition'
  libelle: string
  description: string
  statut: StatutObligation
  echeance: string
  delai: DelaiObligation
  /** Mission validée moins de 48 h avant son début : à traiter tout de suite. */
  derniere_minute: boolean
  valide_le: string | null
  valide_par: string | null
  transmis_le: string | null
  reference: string | null
  interimaire_nom: string
  entreprise_nom: string
  mission_metier: string
  mission_debut: string
  /** État du contrat généré, `null` tant qu'il n'est pas généré. */
  contrat_statut: 'a_signer' | 'signe' | 'annule' | null
  id_contrat: number | null
}

export const listerObligations = (statut?: StatutObligation) =>
  requete<Obligation[]>('/obligations/', { params: { statut, limit: 200 } })

export const validerObligation = (id: number) =>
  requete<Obligation>(`/obligations/${id}/valider`, { method: 'POST' })

export const transmettreObligation = (id: number, reference: string | null) =>
  requete<Obligation>(`/obligations/${id}/transmettre`, { method: 'POST', body: { reference } })

export interface ResultatLot {
  validees: Obligation[]
  /** Formalités laissées telles quelles, avec la raison (déjà validée, numéro de sécurité sociale manquant…). */
  refusees: { id_obligation: number; raison: string }[]
}

/** Valide plusieurs formalités d'un clic ; chacune est jugée seule. */
export const validerObligations = (ids: number[]) =>
  requete<ResultatLot>('/obligations/valider-lot', { method: 'POST', body: { ids } })
