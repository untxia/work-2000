import { requete, telecharger } from './client'
import type { CategorieCoffre, DocumentCoffre } from './moi'

export type { CategorieCoffre, DocumentCoffre }

export const listerCoffre = (idInterimaire: number) => requete<DocumentCoffre[]>(`/interimaires/${idInterimaire}/coffre`)

export const deposerDansLeCoffre = (
  idInterimaire: number,
  saisie: { categorie: CategorieCoffre; libelle: string; nom_fichier: string; /** Fichier en base64. */ contenu: string },
) => requete<DocumentCoffre>(`/interimaires/${idInterimaire}/coffre`, { method: 'POST', body: saisie })

export const retirerDuCoffre = (idInterimaire: number, idDocument: number) =>
  requete<void>(`/interimaires/${idInterimaire}/coffre/${idDocument}`, { method: 'DELETE' })

export const telechargerDuCoffreAgence = (idInterimaire: number, idDocument: number, nom: string) =>
  telecharger(`/interimaires/${idInterimaire}/coffre/${idDocument}/fichier`, nom)
