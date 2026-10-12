/** Types des échanges avec l'API. À garder alignés sur apps/api (docs/ENDPOINTS.md). */

export type Canal = 'email' | 'sms' | 'whatsapp'
export type StatutEnvoi = 'en_attente' | 'envoye' | 'lu' | 'accepte' | 'rejete'

export interface Competence {
  id_competence: number
  nom: string
  description: string | null
}

export interface PerimetreCompetence {
  id_competence: number
  obligatoire: boolean
}

export interface Perimetre {
  id_perimetre: number
  metier: string | null
  code_rome: string | null
  localisation: string
  rayon_km: number | null
  experience_min: number | null
  experience_max: number | null
  description: string | null
  competences: PerimetreCompetence[]
}

/** Champs saisis dans le formulaire de périmètre. */
export interface PerimetreSaisie {
  metier: string | null
  code_rome: string | null
  localisation: string
  rayon_km: number | null
  experience_min: number | null
  experience_max: number | null
  description: string | null
}

/** Détail d'un critère du score : poids en %, note de 0 à 100 et explication. */
export interface CritereScore {
  poids: number
  obtenu: number
  commentaire: string
}

export interface CandidatClasse {
  id_candidat: number
  prenom: string
  nom: string
  titre_poste: string | null
  localisation: string | null
  statut_disponibilite: string
  score: number
  criteres: Record<string, CritereScore>
}

export interface Candidat {
  id_candidat: number
  prenom: string
  nom: string
  consentement_envoi: boolean
  canal_prefere: Canal | null
}

export interface Interdiction {
  id_interdiction: number
  id_entreprise: number
  raison: string | null
}

export interface Entreprise {
  id_entreprise: number
  nom: string
  secteur: string | null
  localisation: string | null
  email_contact: string
  accepte_profils: boolean
  motif_refus: string | null
  canal_prefere: Canal | null
}

export interface Envoi {
  id_envoi: number
  id_candidat: number
  id_entreprise: number
  id_perimetre: number | null
  candidat_nom: string
  entreprise_nom: string
  canal: Canal
  statut: StatutEnvoi
  score: number | null
  date_envoi: string
  log_rgpd: string | null
}
