import { requete, telecharger } from './client'
import type { HeuresSaisies, Releve, StatutReleve } from './moi'

export type { StatutReleve }

export interface ReleveAgence extends Releve {
  id_mission: number
  id_interimaire: number
  interimaire_nom: string
  entreprise: string
  metier: string
  prevu_debut: string
  prevu_fin: string
}

export interface ReleveManquant {
  id_affectation: number
  id_mission: number
  id_interimaire: number
  interimaire_nom: string
  entreprise: string
  metier: string
  debut: string
  fin: string
}

export const listerReleves = (statut?: StatutReleve) => requete<ReleveAgence[]>('/releves', { params: { statut, limit: 500 } })

export const relevesManquants = () => requete<ReleveManquant[]>('/releves/manquants')

export const saisirPourLaPersonne = (idAffectation: number, heures: HeuresSaisies) =>
  requete<Releve>(`/releves/affectation/${idAffectation}`, { method: 'PUT', body: heures })

export const validerReleve = (id: number) => requete<Releve>(`/releves/${id}/valider`, { method: 'POST' })

export const contesterReleve = (id: number, motif: string) =>
  requete<Releve>(`/releves/${id}/contester`, { method: 'POST', body: { motif } })

/** Export CSV des heures validées d'une période, pour la paie. */
export const exporterLesHeures = (du: string, au: string) =>
  telecharger(`/releves/export.csv?du=${encodeURIComponent(du)}&au=${encodeURIComponent(au)}`, 'heures-validees.csv')
