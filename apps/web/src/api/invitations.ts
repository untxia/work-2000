import { requete } from './client'

/** L'espace personnel s'ouvre pour un intérimaire ou un candidat. */
export type TypePersonne = 'interimaires' | 'candidats'

export interface Acces {
  existe: boolean
  actif: boolean
  /** `null` tant que la personne n'a pas créé son mot de passe et ouvert son espace. */
  derniere_connexion: string | null
  email: string | null
}

export interface Invitation {
  email: string
  /** Lien pour créer son mot de passe, valable 7 jours : à transmettre soi-même si le mail n'est pas parti. */
  lien: string | null
  compte_cree: boolean
  mail_envoye: boolean
  raison_mail: string | null
}

export const accesDeLaPersonne = (type: TypePersonne, id: number) => requete<Acces>(`/invitations/${type}/${id}`)

export const inviterLaPersonne = (type: TypePersonne, id: number) =>
  requete<Invitation>(`/invitations/${type}/${id}`, { method: 'POST' })

export const changerAcces = (type: TypePersonne, id: number, actif: boolean) =>
  requete<Acces>(`/invitations/${type}/${id}`, { method: 'PATCH', body: { actif } })
