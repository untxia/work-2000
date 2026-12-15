import { requete } from './client'
import type { StatutContrat } from './moi'

export type { StatutContrat }

export type MotifRecours = 'accroissement_activite' | 'remplacement' | 'saisonnier' | 'usage'

export interface ContratLigne {
  id_contrat: number
  id_obligation: number
  id_affectation: number
  statut: StatutContrat
  interimaire_nom: string
  entreprise: string
  metier: string
  debut: string
  fin: string
  signe_le: string | null
  cree_le: string
}

export interface ContratDetail extends ContratLigne {
  contenu: string
  empreinte: string
}

export interface ContratSaisie {
  motif_recours: MotifRecours
  salarie_remplace: string | null
  qualification: string
  /** Taux horaire brut, en euros. */
  remuneration_horaire: string
}

export const listerContrats = (statut?: StatutContrat) => requete<ContratLigne[]>('/contrats', { params: { statut } })

export const obtenirContrat = (id: number) => requete<ContratDetail>(`/contrats/${id}`)

export const genererContrat = (idObligation: number, saisie: ContratSaisie) =>
  requete<ContratDetail>(`/contrats/obligation/${idObligation}`, { method: 'PUT', body: saisie })

export const annulerContrat = (id: number) => requete<ContratDetail>(`/contrats/${id}/annuler`, { method: 'POST' })
