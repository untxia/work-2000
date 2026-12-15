import { parametresListe, requete, type ParametresListe } from './client'
import type { Entreprise, EntrepriseSaisie } from './types'

export const listerEntreprises = (liste: ParametresListe = {}) =>
  requete<Entreprise[]>('/entreprises-utilisatrices/', { params: parametresListe(liste) })

export const obtenirEntreprise = (id: number) => requete<Entreprise>(`/entreprises-utilisatrices/${id}`)

export const creerEntreprise = (saisie: EntrepriseSaisie) =>
  requete<Entreprise>('/entreprises-utilisatrices/', { method: 'POST', body: saisie })

export const modifierEntreprise = (id: number, modification: Partial<EntrepriseSaisie> & { accepte_profils?: boolean }) =>
  requete<Entreprise>(`/entreprises-utilisatrices/${id}`, { method: 'PATCH', body: modification })

/** Marque l'entreprise comme refusant les profils : tout envoi vers elle est bloqué. */
export const refuserProfils = (id: number, motif: string | null) =>
  requete<Entreprise>(`/entreprises-utilisatrices/${id}/refuser`, { method: 'POST', body: { motif } })

export interface AccesPortail {
  id_acces: number
  libelle: string | null
  cree_le: string
  expire_le: string
  revoque_le: string | null
  dernier_acces: string | null
}

export interface AccesPortailCree extends AccesPortail {
  /** Lien complet du portail : montré une seule fois. */
  lien: string
  /** Vrai si le lien a aussi été envoyé par mail à l'adresse de contact. */
  envoye: boolean
}

export const listerAccesPortail = (idEntreprise: number) =>
  requete<AccesPortail[]>(`/entreprises-utilisatrices/${idEntreprise}/acces`)

export const creerAccesPortail = (idEntreprise: number, libelle: string | null, envoyer: boolean) =>
  requete<AccesPortailCree>(`/entreprises-utilisatrices/${idEntreprise}/acces`, {
    method: 'POST',
    body: { libelle, envoyer },
  })

export const revoquerAccesPortail = (idEntreprise: number, idAcces: number) =>
  requete<AccesPortail>(`/entreprises-utilisatrices/${idEntreprise}/acces/${idAcces}/revoquer`, { method: 'POST' })
