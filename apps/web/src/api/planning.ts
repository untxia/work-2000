import { requete } from './client'
import type { Calendrier, Indisponibilite, IndisponibiliteSaisie } from './types'

/** Créneaux et indisponibilités sur [du, au[ (dates ISO locales, 93 jours au plus). */
export const lireCalendrier = (du: string, au: string) =>
  requete<Calendrier>('/planning/', { params: { du, au } })

export const listerIndisponibilites = (idInterimaire: number) =>
  requete<Indisponibilite[]>(`/interimaires/${idInterimaire}/indisponibilites`)

export const declarerIndisponibilite = (idInterimaire: number, saisie: IndisponibiliteSaisie) =>
  requete<Indisponibilite>(`/interimaires/${idInterimaire}/indisponibilites`, { method: 'POST', body: saisie })

export const supprimerIndisponibilite = (idInterimaire: number, id: number) =>
  requete<void>(`/interimaires/${idInterimaire}/indisponibilites/${id}`, { method: 'DELETE' })
