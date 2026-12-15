import { requete } from './client'
import type { Releve, StatutReleve } from './moi'

/** Le portail d'une entreprise n'utilise pas la connexion de l'agence : chaque appel porte le jeton de son lien. */

export interface EntreprisePortail {
  nom: string
  libelle_acces: string | null
  acces_expire_le: string
}

export interface MissionPortail {
  id_mission: number
  metier: string
  localisation: string
  date_debut: string
  date_fin: string
  nombre_postes: number
  statut: 'ajoutee' | 'en_cours' | 'finie' | 'annulee'
  origine: 'agence' | 'entreprise'
  precisions: string | null
  /** Intérimaires dont la venue est confirmée par l'agence. */
  interimaires: string[]
}

export interface RelevePortail extends Releve {
  interimaire: string
  metier: string
  prevu_debut: string
  prevu_fin: string
}

export interface BesoinSaisie {
  metier: string
  localisation: string
  date_debut: string
  date_fin: string
  nombre_postes: number
  precisions: string | null
}

export const monEntreprise = (jeton: string) => requete<EntreprisePortail>('/portail/moi', { jeton })

export const missionsDuPortail = (jeton: string) => requete<MissionPortail[]>('/portail/missions', { jeton })

export const exprimerUnBesoin = (jeton: string, besoin: BesoinSaisie) =>
  requete<MissionPortail>('/portail/besoins', { method: 'POST', body: besoin, jeton })

export const annulerUnBesoin = (jeton: string, id: number) =>
  requete<MissionPortail>(`/portail/besoins/${id}/annuler`, { method: 'POST', jeton })

export const relevesDuPortail = (jeton: string, statut?: StatutReleve) =>
  requete<RelevePortail[]>('/portail/releves', { params: { statut }, jeton })

export const validerLesHeures = (jeton: string, id: number) =>
  requete<Releve>(`/portail/releves/${id}/valider`, { method: 'POST', jeton })

export const contesterLesHeures = (jeton: string, id: number, motif: string) =>
  requete<Releve>(`/portail/releves/${id}/contester`, { method: 'POST', body: { motif }, jeton })
