import { parametresListe, requete, telecharger, type ParametresListe } from './client'
import type { DocumentInterimaire, Dossier, Interimaire, InterimaireSaisie, PlanningItem, TypeDocument } from './types'

export const listerInterimaires = (liste: ParametresListe = {}) =>
  requete<Interimaire[]>('/interimaires/', { params: parametresListe(liste) })

export const obtenirInterimaire = (id: number) => requete<Interimaire>(`/interimaires/${id}`)

export const creerInterimaire = (saisie: InterimaireSaisie) =>
  requete<Interimaire>('/interimaires/', { method: 'POST', body: saisie })

export const supprimerInterimaire = (id: number) => requete<void>(`/interimaires/${id}`, { method: 'DELETE' })

export const dossierInterimaire = (id: number) => requete<Dossier>(`/interimaires/${id}/dossier`)

export const planningInterimaire = (id: number) => requete<PlanningItem[]>(`/interimaires/${id}/planning`)

export const listerDocuments = (id: number) => requete<DocumentInterimaire[]>(`/interimaires/${id}/documents`)

export const ajouterDocument = (id: number, typeDocument: TypeDocument, dateExpiration: string | null) =>
  requete<DocumentInterimaire>(`/interimaires/${id}/documents`, {
    method: 'POST',
    body: { type_document: typeDocument, date_expiration: dateExpiration },
  })

export const retirerDocument = (id: number, idDocument: number) =>
  requete<void>(`/interimaires/${id}/documents/${idDocument}`, { method: 'DELETE' })

/** Contrôle d'une pièce déposée par la personne : la valider, ou la refuser en disant pourquoi. */
export const verifierDocument = (id: number, idDocument: number, verification: 'verifie' | 'refuse', commentaire?: string) =>
  requete<DocumentInterimaire>(`/interimaires/${id}/documents/${idDocument}/verification`, {
    method: 'PATCH',
    body: { verification, commentaire },
  })

export const telechargerDocument = (id: number, idDocument: number, nom: string) =>
  telecharger(`/interimaires/${id}/documents/${idDocument}/fichier`, nom)

/** Modification partielle : seuls les champs fournis changent. */
export const modifierInterimaire = (id: number, saisie: Partial<InterimaireSaisie>) =>
  requete<Interimaire>(`/interimaires/${id}`, { method: 'PATCH', body: saisie })
