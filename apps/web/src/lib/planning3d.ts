/**
 * Disposition du planning en trois dimensions : calcul pur des blocs (positions et tailles), sans
 * Three.js, pour pouvoir le tester. Le dessin est dans features/planning/Planning3D.tsx.
 *
 * Repère : x = jours depuis le début de la période (semaine ou mois), z = une ligne par intérimaire,
 * y = hauteur du bloc. Une unité = un jour. La hauteur dit l'état : validé haut, proposé plus bas, indisponibilité à plat.
 */

import type { Calendrier, StatutAffectation } from '../api/types'
import { couleurEntreprise } from './couleurs'
import { formatPeriode } from './format'
import { LIBELLES_STATUT_AFFECTATION } from './libelles'

const JOUR_MS = 24 * 60 * 60 * 1000
/** Profondeur d'une piste de créneau (z) et marge entre deux intérimaires. */
const PROFONDEUR_PISTE = 1.05
const MARGE_LIGNE = 0.7
const HAUTEUR: Record<StatutAffectation | 'indisponibilite', number> = {
  valide: 1,
  propose: 0.55,
  annule: 0.1,
  indisponibilite: 0.12,
}

export interface Bloc3D {
  cle: string
  type: 'creneau' | 'indisponibilite'
  statut?: StatutAffectation
  /** Centre du bloc : jours depuis le début de la période, à 0 h. */
  x: number
  /** Centre du bloc sur la profondeur. */
  z: number
  largeur: number
  profondeur: number
  hauteur: number
  titre: string
  detail: string
  idMission?: number
  /** Couleur de l'entreprise (CSS) ; absente pour une indisponibilité. */
  couleur?: string
}

export interface Ligne3D {
  id: number
  nom: string
  /** Centre de la ligne sur la profondeur. */
  z: number
}

export interface Scene3D {
  blocs: Bloc3D[]
  lignes: Ligne3D[]
  /** Étendue totale de la scène : nombre de jours de la période, et profondeur. */
  largeur: number
  profondeur: number
}

interface Segment {
  cle: string
  idInterimaire: number
  nom: string
  debut: number
  fin: number
  bloc: Omit<Bloc3D, 'x' | 'z' | 'largeur' | 'profondeur' | 'cle'>
}

/** Jours depuis le début de la période, bornés à la période affichée. */
function enJours(iso: string, debut: Date, jours: number): number {
  return Math.min(jours, Math.max(0, (new Date(iso).getTime() - debut.getTime()) / JOUR_MS))
}

function segments(calendrier: Calendrier, debut: Date, jours: number): Segment[] {
  const liste: Segment[] = []
  for (const c of calendrier.creneaux) {
    liste.push({
      cle: `a${c.id_affectation}`,
      idInterimaire: c.id_interimaire,
      nom: c.interimaire_nom,
      debut: enJours(c.debut, debut, jours),
      fin: enJours(c.fin, debut, jours),
      bloc: {
        type: 'creneau',
        statut: c.statut,
        hauteur: HAUTEUR[c.statut],
        titre: `${c.metier} · ${c.entreprise}`,
        detail: `${c.interimaire_nom} — ${LIBELLES_STATUT_AFFECTATION[c.statut]} — ${formatPeriode(c.debut, c.fin)}`,
        idMission: c.id_mission,
        couleur: couleurEntreprise(c.id_entreprise),
      },
    })
  }
  for (const x of calendrier.indisponibilites) {
    liste.push({
      cle: `i${x.id_indisponibilite}`,
      idInterimaire: x.id_interimaire,
      nom: x.interimaire_nom,
      debut: enJours(x.debut, debut, jours),
      fin: enJours(x.fin, debut, jours),
      bloc: {
        type: 'indisponibilite',
        hauteur: HAUTEUR.indisponibilite,
        titre: 'Indisponible',
        detail: `${x.interimaire_nom}${x.motif ? ` — ${x.motif}` : ''} — ${formatPeriode(x.debut, x.fin)}`,
      },
    })
  }
  return liste.filter((s) => s.fin > s.debut)
}

/** Répartit des segments sur des pistes pour que deux segments qui se chevauchent ne se superposent pas. */
function pistes(segs: Segment[]): Map<string, number> {
  const fins: number[] = []
  const piste = new Map<string, number>()
  for (const s of [...segs].sort((a, b) => a.debut - b.debut || a.fin - b.fin)) {
    let i = fins.findIndex((fin) => fin <= s.debut)
    if (i === -1) {
      i = fins.length
      fins.push(0)
    }
    fins[i] = s.fin
    piste.set(s.cle, i)
  }
  return piste
}

/** Nombre de jours de la période du calendrier (7 pour une semaine, 28 à 31 pour un mois). */
export function joursDeLaPeriode(calendrier: Calendrier): number {
  return Math.max(1, Math.round((new Date(calendrier.au).getTime() - new Date(calendrier.du).getTime()) / JOUR_MS))
}

export function disposerPlanning(calendrier: Calendrier, debut: Date): Scene3D {
  const jours = joursDeLaPeriode(calendrier)
  const tous = segments(calendrier, debut, jours)
  const parPersonne = new Map<number, Segment[]>()
  for (const s of tous) parPersonne.set(s.idInterimaire, [...(parPersonne.get(s.idInterimaire) ?? []), s])

  const personnes = [...parPersonne.entries()]
    .map(([id, segs]) => ({ id, nom: segs[0].nom, segs }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

  const blocs: Bloc3D[] = []
  const lignes: Ligne3D[] = []
  let z = 0
  for (const p of personnes) {
    const piste = pistes(p.segs)
    const nombrePistes = Math.max(...piste.values()) + 1
    const profondeurLigne = nombrePistes * PROFONDEUR_PISTE
    lignes.push({ id: p.id, nom: p.nom, z: z + profondeurLigne / 2 })
    for (const s of p.segs) {
      blocs.push({
        ...s.bloc,
        cle: s.cle,
        x: (s.debut + s.fin) / 2,
        z: z + (piste.get(s.cle)! + 0.5) * PROFONDEUR_PISTE,
        largeur: s.fin - s.debut,
        profondeur: PROFONDEUR_PISTE * 0.85,
      })
    }
    z += profondeurLigne + MARGE_LIGNE
  }
  return { blocs, lignes, largeur: jours, profondeur: Math.max(z - MARGE_LIGNE, 0) }
}
