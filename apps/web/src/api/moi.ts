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
  adresse: string | null
  /** Lien qui ouvre l'itinéraire dans l'application de cartes. */
  itineraire: string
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

// --- heures, contrats, coffre-fort, demandes -------------------------------------------------------------------------

export type StatutReleve = 'saisi' | 'valide' | 'conteste'

export interface Releve {
  id_releve: number
  id_affectation: number
  debut: string
  fin: string
  pause_minutes: number
  /** Minutes travaillées, pause déduite. */
  minutes: number
  statut: StatutReleve
  saisi_par: string
  saisi_le: string
  valide_par: string | null
  valide_le: string | null
  motif_contestation: string | null
}

export interface MonReleveCreneau {
  id_affectation: number
  metier: string
  entreprise: string
  localisation: string
  debut: string
  fin: string
  pause_minutes: number
  releve: Releve | null
}

export interface HeuresSaisies {
  debut: string
  fin: string
  pause_minutes: number
}

export const mesReleves = () => requete<MonReleveCreneau[]>('/moi/releves')

export const saisirMesHeures = (idAffectation: number, heures: HeuresSaisies) =>
  requete<MonReleveCreneau>(`/moi/releves/${idAffectation}`, { method: 'PUT', body: heures })

export type StatutContrat = 'a_signer' | 'signe' | 'annule'

export interface MonContrat {
  id_contrat: number
  statut: StatutContrat
  entreprise: string
  metier: string
  debut: string
  fin: string
  signe_le: string | null
}

export interface MonContratDetail extends MonContrat {
  contenu: string
}

export const mesContrats = () => requete<MonContrat[]>('/moi/contrats')

export const monContrat = (id: number) => requete<MonContratDetail>(`/moi/contrats/${id}`)

/** Envoie un code à 6 chiffres à mon adresse mail. */
export const demanderUnCodeDeSignature = (id: number) => requete<void>(`/moi/contrats/${id}/code`, { method: 'POST' })

export const signerMonContrat = (id: number, code: string) =>
  requete<MonContratDetail>(`/moi/contrats/${id}/signer`, { method: 'POST', body: { code } })

export const telechargerMonContrat = (id: number) => telecharger(`/moi/contrats/${id}/telecharger`, `contrat-${id}.txt`)

export type CategorieCoffre = 'bulletin_paie' | 'autre'

export interface DocumentCoffre {
  id_document: number
  categorie: CategorieCoffre
  libelle: string
  nom_fichier: string
  taille: number
  depose_le: string
  depose_par: string
}

export const monCoffre = () => requete<DocumentCoffre[]>('/moi/coffre')

export const telechargerDuCoffre = (id: number, nom: string) => telecharger(`/moi/coffre/${id}/fichier`, nom)

export type StatutAcompte = 'en_attente' | 'accordee' | 'refusee'

export interface MonAcompte {
  id_demande: number
  montant_euros: number
  statut: StatutAcompte
  demande_le: string
  traite_le: string | null
  motif_refus: string | null
}

export interface MonMessage {
  id_message: number
  contenu: string
  envoye_le: string
  traite_le: string | null
}

export const mesAcomptes = () => requete<MonAcompte[]>('/moi/acomptes')

export const demanderUnAcompte = (montantEuros: number) =>
  requete<MonAcompte>('/moi/acomptes', { method: 'POST', body: { montant_euros: montantEuros } })

export const mesMessagesALAgence = () => requete<MonMessage[]>('/moi/messages-agence')

export const ecrireALAgence = (contenu: string) =>
  requete<MonMessage>('/moi/messages-agence', { method: 'POST', body: { contenu } })

/** Mon planning à venir au format agenda, à ouvrir dans le calendrier du téléphone. */
export const telechargerMonAgenda = () => telecharger('/moi/planning.ics', 'planning-vyra.ics')
