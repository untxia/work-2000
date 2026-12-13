import { requete, telecharger } from './client'
import type { Canal } from './types'

/** État d'un élément du dossier : à fournir (`manquant`), déposé et en attente de contrôle, à refaire ou périmé. */
export type EtatPiece = 'manquant' | 'a_verifier' | 'verifie' | 'refuse' | 'expire'

export interface ACompleter {
  code: string
  libelle: string
  etat: Exclude<EtatPiece, 'verifie'>
}

export interface MonProfil {
  type: 'interimaire' | 'candidat'
  prenom: string
  nom: string
  email: string
  telephone: string | null
  localisation: string | null
  canal_prefere: Canal | null
  consentement: boolean
  permis_conduire: string | null
  rib_masque: string | null
  numero_secu_masque: string | null
  statut_disponibilite: string | null
  a_completer: ACompleter[]
}

export interface ModificationProfil {
  telephone?: string
  localisation?: string
  /** `null` : sans préférence. */
  canal_prefere?: Canal | null
  consentement?: boolean
  permis_conduire?: string
  rib?: string
  numero_secu?: string
  statut_disponibilite?: string
}

export interface MonCreneau {
  id_affectation: number
  id_mission: number
  metier: string
  entreprise: string
  localisation: string
  debut: string
  fin: string
  pause_minutes: number
  note: string | null
  statut: 'propose' | 'valide'
  reponse: 'en_attente' | 'accepte' | 'refuse'
  reponse_motif: string | null
}

export interface MonAbsence {
  id_indisponibilite: number
  debut: string
  fin: string
  motif: string | null
  origine: 'agence' | 'interimaire'
  retirable: boolean
}

export interface MonPlanning {
  du: string
  au: string
  creneaux: MonCreneau[]
  absences: MonAbsence[]
}

export interface AbsenceCreee {
  absence: MonAbsence
  /** Missions déjà validées sur la période : elles ne sont pas annulées, l'agence est prévenue. */
  creneaux_concernes: MonCreneau[]
}

export interface PieceDemandee {
  type_document: string
  libelle: string
  etat: EtatPiece
  id_document: number | null
}

export interface MonDocument {
  id_document: number
  type_document: string
  nom_fichier: string | null
  taille: number | null
  date_reception: string
  date_expiration: string | null
  verification: 'verifie' | 'a_verifier' | 'refuse'
  /** Raison du refus, quand l'agence a refusé la pièce. */
  commentaire: string | null
}

export interface MesDocuments {
  requis: PieceDemandee[]
  documents: MonDocument[]
}

export const monEspace = () => requete<MonProfil>('/moi')

export const modifierMonProfil = (modification: ModificationProfil) =>
  requete<MonProfil>('/moi/profil', { method: 'PATCH', body: modification })

export const monPlanning = (du: string, au: string) => requete<MonPlanning>('/moi/planning', { params: { du, au } })

/** « Je suis là » (`accepte`) ou « je ne peux pas » (`refuse`) : un avis, l'agence valide ensuite. */
export const repondreAuCreneau = (id: number, reponse: 'accepte' | 'refuse', motif?: string) =>
  requete<MonCreneau>(`/moi/creneaux/${id}/reponse`, { method: 'POST', body: { reponse, motif } })

export const mesAbsences = () => requete<MonAbsence[]>('/moi/absences')

export const declarerMonAbsence = (saisie: { debut: string; fin: string; motif: string | null }) =>
  requete<AbsenceCreee>('/moi/absences', { method: 'POST', body: saisie })

export const retirerMonAbsence = (id: number) => requete<void>(`/moi/absences/${id}`, { method: 'DELETE' })

export const mesDocuments = () => requete<MesDocuments>('/moi/documents')

export const deposerUnDocument = (saisie: {
  type_document: string
  nom_fichier: string
  /** Contenu du fichier en base64. */
  contenu: string
  date_expiration: string | null
}) => requete<MonDocument>('/moi/documents', { method: 'POST', body: saisie })

export const retirerMonDocument = (id: number) => requete<void>(`/moi/documents/${id}`, { method: 'DELETE' })

export const telechargerMonDocument = (id: number, nom: string) => telecharger(`/moi/documents/${id}/fichier`, nom)

/** Je quitte l'agence : mes données sont effacées et mon compte fermé (refusé si une mission validée est en cours). */
export const meDesinscrire = () => requete<void>('/moi/desinscription', { method: 'POST' })
