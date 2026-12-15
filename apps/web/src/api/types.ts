/** Types des échanges avec l'API. À garder alignés sur apps/api (docs/ENDPOINTS.md). */

export type Canal = 'email' | 'sms' | 'whatsapp'
export type StatutEnvoi = 'en_attente' | 'envoye' | 'lu' | 'accepte' | 'rejete'
export type StatutMission = 'ajoutee' | 'en_cours' | 'finie' | 'annulee'
export type StatutAffectation = 'propose' | 'valide' | 'annule'
export type OrigineAffectation = 'manuel' | 'agent'
export type TypeDocument =
  | 'piece_identite'
  | 'justificatif_rib'
  | 'attestation_secu'
  | 'permis_conduire'
  | 'visite_medicale'
  | 'caces'
  | 'habilitation_electrique'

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
  email: string
  telephone: string | null
  localisation: string
  /** Texte libre ; le scoring reconnaît « immédiat », « semaine » et « indisponible ». */
  statut_disponibilite: string
  experience_annees: number | null
  metier: string | null
  titre_poste: string | null
  code_rome: string | null
  consentement_envoi: boolean
  canal_prefere: Canal | null
  /** Identifiants des compétences du candidat. */
  competences: number[]
}

/** Champs saisis dans le formulaire de candidat (l'email ne se modifie pas après création). */
export interface CandidatSaisie {
  prenom: string
  nom: string
  email: string
  telephone: string | null
  localisation: string
  statut_disponibilite: string
  experience_annees: number | null
  metier: string | null
  titre_poste: string | null
  code_rome: string | null
  consentement_envoi: boolean
  canal_prefere: Canal | null
}

export interface EntrepriseSaisie {
  nom: string
  secteur: string | null
  localisation: string | null
  adresse: string | null
  email_contact: string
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
  adresse: string | null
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

/** RIB et numéro de sécu ne sont jamais renvoyés en clair : seule la version masquée l'est. */
export interface Interimaire {
  id_interimaire: number
  prenom: string
  nom: string
  email: string
  telephone: string | null
  localisation: string | null
  canal_prefere: Canal | null
  consentement_contact: boolean
  permis_conduire: string | null
  rib_masque: string | null
  numero_secu_masque: string | null
  date_dernier_contact: string
}

export interface InterimaireSaisie {
  prenom: string
  nom: string
  email: string
  telephone: string | null
  localisation: string | null
  canal_prefere: Canal | null
  consentement_contact: boolean
  permis_conduire: string | null
  rib: string | null
  numero_secu: string | null
}

export interface DocumentInterimaire {
  id_document: number
  type_document: TypeDocument
  date_reception: string
  date_expiration: string | null
  /** `a_verifier` : déposée par la personne, en attente de contrôle ; `refuse` : à redéposer. */
  verification: 'verifie' | 'a_verifier' | 'refuse'
  /** Raison du refus. */
  commentaire: string | null
  /** Renseignés quand la personne a déposé un fichier (sinon la pièce a été notée à la main). */
  nom_fichier: string | null
  taille: number | null
}

export interface Dossier {
  complet: boolean
  donnees_manquantes: string[]
  documents_manquants: TypeDocument[]
  documents_expires: TypeDocument[]
  documents_refuses: TypeDocument[]
  documents_a_verifier: TypeDocument[]
}

export interface PlanningItem {
  id_affectation: number
  id_mission: number
  entreprise: string
  metier: string
  localisation: string
  debut: string
  fin: string
  statut: StatutAffectation
  origine: OrigineAffectation
}

export interface Mission {
  id_mission: number
  id_entreprise: number
  entreprise_nom: string
  entreprise_secteur: string | null
  metier: string
  localisation: string
  date_debut: string
  date_fin: string
  nombre_postes: number
  statut: StatutMission
  /** Qui a demandé la mission : l'agence, ou l'entreprise depuis son portail. */
  origine: 'agence' | 'entreprise'
  precisions: string | null
}

export interface MissionSaisie {
  id_entreprise: number
  metier: string
  localisation: string
  date_debut: string
  date_fin: string
  nombre_postes: number
}

export interface Affectation {
  id_affectation: number
  id_mission: number
  id_interimaire: number
  interimaire_nom: string
  mission_metier: string
  mission_debut: string | null
  mission_fin: string | null
  entreprise_nom: string
  debut: string
  fin: string
  statut: StatutAffectation
  origine: OrigineAffectation
  valide_le: string | null
  /** Pourquoi l'agent a proposé cette personne (points et raisons). */
  motif: string | null
  /** Renseigné quand l'intérimaire a été déclaré absent. */
  motif_absence: string | null
  /** Pause non travaillée du créneau, en minutes. */
  pause_minutes: number
  note: string | null
  /** Points d'attention sur le dossier de l'intérimaire ; ne bloquent pas la validation. */
  alertes: string[]
  /** Avis donné par la personne dans son espace personnel : un avis, jamais une validation ni une annulation. */
  reponse_interimaire: 'en_attente' | 'accepte' | 'refuse'
  reponse_motif: string | null
}

export interface Disponible {
  id_interimaire: number
  prenom: string
  nom: string
  canal_prefere: Canal | null
  consentement_contact: boolean
  dossier_complet: boolean
}

/** Période pendant laquelle un intérimaire ne peut pas travailler. */
export interface Indisponibilite {
  id_indisponibilite: number
  id_interimaire: number
  debut: string
  fin: string
  motif: string | null
}

export interface IndisponibiliteSaisie {
  debut: string
  fin: string
  motif: string | null
}

export interface CreneauCalendrier {
  id_affectation: number
  id_mission: number
  id_interimaire: number
  interimaire_nom: string
  id_entreprise: number
  entreprise: string
  /** Secteur de l'entreprise : il donne la couleur (une par thème). */
  secteur: string | null
  metier: string
  localisation: string
  debut: string
  fin: string
  statut: StatutAffectation
  origine: OrigineAffectation
}

export interface IndisponibiliteCalendrier {
  id_indisponibilite: number
  id_interimaire: number
  interimaire_nom: string
  debut: string
  fin: string
  motif: string | null
}

export interface Calendrier {
  du: string
  au: string
  creneaux: CreneauCalendrier[]
  indisponibilites: IndisponibiliteCalendrier[]
}
