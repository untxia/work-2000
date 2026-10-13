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
