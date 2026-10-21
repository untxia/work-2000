import { requete } from './client'
import type { TypeDocument } from './types'

export interface PieceASignaler {
  id_interimaire: number
  interimaire_nom: string
  id_document: number
  type_document: TypeDocument
  date_reception: string
}

export interface EmpechementSignale {
  id_affectation: number
  id_mission: number
  id_interimaire: number
  interimaire_nom: string
  metier: string
  entreprise: string
  debut: string
  fin: string
  motif: string | null
}

export interface AbsenceASignaler {
  id_indisponibilite: number
  id_interimaire: number
  interimaire_nom: string
  debut: string
  fin: string
  motif: string | null
  /** Missions validées que cette absence touche. */
  missions: EmpechementSignale[]
}

/** Ce que les intérimaires ont fait dans leur espace personnel et que l'agence doit traiter. */
export interface Signalements {
  pieces_a_verifier: PieceASignaler[]
  empechements: EmpechementSignale[]
  absences_a_traiter: AbsenceASignaler[]
}

export const AUCUN_SIGNALEMENT: Signalements = { pieces_a_verifier: [], empechements: [], absences_a_traiter: [] }

export const listerSignalements = () => requete<Signalements>('/signalements/')

export const nombreDeSignalements = (s: Signalements) =>
  s.pieces_a_verifier.length + s.empechements.length + s.absences_a_traiter.length
