import { requete } from './client'

export type TypePersonne = 'candidat' | 'interimaire'

export interface Echeance {
  type: TypePersonne
  id: number
  nom: string
  dernier_contact: string
  prevenu_le: string | null
  /** Date à partir de laquelle la suppression est possible (rétention écoulée et préavis respecté). */
  suppression_possible_le: string
}

export interface Echeances {
  retention_jours: number
  preavis_jours: number
  a_prevenir: Echeance[]
  a_supprimer: Echeance[]
}

export const listerEcheances = () => requete<Echeances>('/rgpd/echeances')

export const enregistrerPrevenance = (type: TypePersonne, id: number) =>
  requete<Echeance>('/rgpd/prevenances', { method: 'POST', body: { type, id } })

/** `simuler` vaut vrai par défaut côté API ; passer faux anonymise réellement les personnes échues. */
export const purger = (simuler: boolean) =>
  requete<Echeance[]>('/rgpd/purge', { method: 'POST', params: { simuler } })

/** Prépare le message de prévenance, à valider dans la file des messages ; l'envoi enregistre la prévenance. */
export const preparerPrevenance = (type: TypePersonne, id: number) =>
  requete<{ id_message: number; statut: string }>('/rgpd/prevenances/preparer', {
    method: 'POST',
    body: { type, id },
  })
