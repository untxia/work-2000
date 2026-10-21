import type { Calendrier, Interimaire, Mission } from '../../api/types'

export interface InterimaireLibre {
  id: number
  nom: string
  /** Une proposition est en attente : pas encore validée, donc toujours « non assigné ». */
  propose: boolean
  /** Indisponible sur une partie de la période. */
  indisponible: boolean
}

export interface SocieteSansInterimaire {
  idEntreprise: number
  nom: string
  secteur: string | null
  missions: { idMission: number; metier: string; propose: boolean }[]
}

export interface NonAssignes {
  interimaires: InterimaireLibre[]
  societes: SocieteSansInterimaire[]
}

/** Missions encore à pourvoir ou en cours : les seules qui attendent des gens. */
const STATUTS_OUVERTS: Mission['statut'][] = ['ajoutee', 'en_cours']

/**
 * Ce qui n'est pas assigné sur la période du calendrier :
 *
 * - les **intérimaires** de l'agence sans aucun créneau *validé* ;
 * - les **sociétés** qui ont une mission ouverte sur la période sans aucun intérimaire *validé* dessus.
 *
 * Une simple proposition ne compte pas comme une assignation (elle est signalée). Les candidats n'apparaissent pas :
 * ils ne sont pas affectables à une mission avant d'être intérimaires. Limite : la liste d'intérimaires et celle
 * des missions viennent de pages de 100, comme ailleurs dans le planning.
 */
export function calculerNonAssignes(calendrier: Calendrier, interimaires: Interimaire[], missions: Mission[]): NonAssignes {
  const du = new Date(calendrier.du)
  const au = new Date(calendrier.au)
  const valides = calendrier.creneaux.filter((c) => c.statut === 'valide')
  const proposes = calendrier.creneaux.filter((c) => c.statut === 'propose')

  const interimairesValides = new Set(valides.map((c) => c.id_interimaire))
  const interimairesProposes = new Set(proposes.map((c) => c.id_interimaire))
  const indisponibles = new Set(calendrier.indisponibilites.map((x) => x.id_interimaire))
  const libres = interimaires
    .filter((i) => !interimairesValides.has(i.id_interimaire))
    .map((i) => ({
      id: i.id_interimaire,
      nom: `${i.prenom} ${i.nom}`,
      propose: interimairesProposes.has(i.id_interimaire),
      indisponible: indisponibles.has(i.id_interimaire),
    }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

  const missionsValidees = new Set(valides.map((c) => c.id_mission))
  const missionsProposees = new Set(proposes.map((c) => c.id_mission))
  const societes = new Map<number, SocieteSansInterimaire>()
  for (const m of missions) {
    const surLaPeriode = new Date(m.date_debut) < au && new Date(m.date_fin) > du
    if (!STATUTS_OUVERTS.includes(m.statut) || !surLaPeriode || missionsValidees.has(m.id_mission)) continue
    const societe = societes.get(m.id_entreprise) ?? { idEntreprise: m.id_entreprise, nom: m.entreprise_nom, secteur: m.entreprise_secteur, missions: [] }
    societe.missions.push({ idMission: m.id_mission, metier: m.metier, propose: missionsProposees.has(m.id_mission) })
    societes.set(m.id_entreprise, societe)
  }

  return {
    interimaires: libres,
    societes: [...societes.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
  }
}
