import { requete } from './client'

/** Rôles de l'agence : ils utilisent tout Vyra selon leurs droits. */
export type Role = 'admin' | 'recruteur' | 'lecteur'
/** Rôles du personnel : ils n'ont accès qu'à leur espace personnel. */
export type RolePersonnel = 'interimaire' | 'candidat'
export type RoleCompte = Role | RolePersonnel

export const estPersonnel = (role: RoleCompte): role is RolePersonnel => role === 'interimaire' || role === 'candidat'

export interface Profil {
  email: string
  nom: string
  role: RoleCompte
  /** `jeton` (compte), `cle_service` ou `acces_ouvert` (développement sans compte). */
  via: 'jeton' | 'cle_service' | 'acces_ouvert'
}

export interface Connexion {
  jeton: string
  nom: string
  email: string
  role: RoleCompte
}

export interface Utilisateur {
  id_utilisateur: number
  email: string
  nom: string
  role: Role
  actif: boolean
  derniere_connexion: string | null
}

export const seConnecter = (email: string, motDePasse: string) =>
  requete<Connexion>('/auth/connexion', { method: 'POST', body: { email, mot_de_passe: motDePasse } })

export const monProfil = () => requete<Profil>('/auth/moi')

export const changerMotDePasse = (ancien: string, nouveau: string) =>
  requete<void>('/auth/mot-de-passe', { method: 'POST', body: { ancien, nouveau } })

export const listerUtilisateurs = () => requete<Utilisateur[]>('/utilisateurs/')

export const creerUtilisateur = (saisie: { email: string; nom: string; mot_de_passe: string; role: Role }) =>
  requete<Utilisateur>('/utilisateurs/', { method: 'POST', body: saisie })

export const modifierUtilisateur = (
  id: number,
  modification: { nom?: string; role?: Role; actif?: boolean; mot_de_passe?: string },
) => requete<Utilisateur>(`/utilisateurs/${id}`, { method: 'PATCH', body: modification })

/** Demande un lien de réinitialisation par mail. La réponse est la même que le compte existe ou non. */
export const demanderReinitialisation = (email: string) =>
  requete<{ message: string }>('/auth/mot-de-passe-oublie', { method: 'POST', body: { email } })

/** Choisit un nouveau mot de passe grâce au jeton du lien reçu par mail. */
export const reinitialiserMotDePasse = (jeton: string, motDePasse: string) =>
  requete<void>('/auth/reinitialiser', { method: 'POST', body: { jeton, mot_de_passe: motDePasse } })
