import { describe, expect, it } from 'vitest'
import type { Calendrier, CreneauCalendrier } from '../api/types'
import { disposerPlanning, joursDeLaPeriode } from './planning3d'

const LUNDI = new Date(2026, 10, 2) // lundi 2 novembre 2026, minuit

const creneau = (surcharge: Partial<CreneauCalendrier>): CreneauCalendrier => ({
  id_affectation: 1, id_mission: 7, id_interimaire: 10, interimaire_nom: 'Nadia Benali', id_entreprise: 1, entreprise: 'Boucherie Lafont', secteur: 'Boucherie',
  metier: 'Boucher', localisation: 'Pau', debut: '2026-11-03T00:00:00', fin: '2026-11-05T00:00:00',
  statut: 'valide', origine: 'agent', ...surcharge,
})

const calendrier = (creneaux: CreneauCalendrier[], indisponibilites: Calendrier['indisponibilites'] = []): Calendrier => ({
  du: '2026-11-02T00:00:00', au: '2026-11-09T00:00:00', creneaux, indisponibilites,
})

describe('disposerPlanning', () => {
  it('place un créneau selon son jour et sa durée', () => {
    const scene = disposerPlanning(calendrier([creneau({})]), LUNDI)
    const [bloc] = scene.blocs
    expect(bloc.x).toBeCloseTo(2) // du mardi 0 h au jeudi 0 h : centre à 2 jours du lundi
    expect(bloc.largeur).toBeCloseTo(2)
    expect(bloc.idMission).toBe(7)
    expect(bloc.titre).toBe('Boucher · Boucherie Lafont')
  })

  it('borne un créneau qui déborde de la semaine', () => {
    const scene = disposerPlanning(
      calendrier([creneau({ debut: '2026-10-28T00:00:00', fin: '2026-11-20T00:00:00' })]),
      LUNDI,
    )
    expect(scene.blocs[0].x).toBeCloseTo(3.5)
    expect(scene.blocs[0].largeur).toBeCloseTo(7)
  })

  it('donne une hauteur par état : validé plus haut que proposé, indisponibilité à plat', () => {
    const scene = disposerPlanning(
      calendrier(
        [creneau({ id_affectation: 1 }), creneau({ id_affectation: 2, id_interimaire: 11, interimaire_nom: 'Zoé', statut: 'propose' })],
        [{ id_indisponibilite: 3, id_interimaire: 12, interimaire_nom: 'Yann', debut: '2026-11-02T00:00:00', fin: '2026-11-04T00:00:00', motif: 'Congés' }],
      ),
      LUNDI,
    )
    const hauteur = (cle: string) => scene.blocs.find((b) => b.cle === cle)!.hauteur
    expect(hauteur('a1')).toBeGreaterThan(hauteur('a2'))
    expect(hauteur('a2')).toBeGreaterThan(hauteur('i3'))
    expect(scene.blocs.find((b) => b.cle === 'i3')!.detail).toContain('Congés')
  })

  it('range les personnes par ordre alphabétique, une ligne chacune', () => {
    const scene = disposerPlanning(
      calendrier([
        creneau({ id_affectation: 1, id_interimaire: 2, interimaire_nom: 'Zoé Martin' }),
        creneau({ id_affectation: 2, id_interimaire: 1, interimaire_nom: 'Ana Dupont' }),
      ]),
      LUNDI,
    )
    expect(scene.lignes.map((l) => l.nom)).toEqual(['Ana Dupont', 'Zoé Martin'])
    expect(scene.lignes[0].z).toBeLessThan(scene.lignes[1].z)
  })

  it('met sur deux pistes deux créneaux qui se chevauchent', () => {
    const scene = disposerPlanning(
      calendrier([
        creneau({ id_affectation: 1, debut: '2026-11-02T00:00:00', fin: '2026-11-05T00:00:00' }),
        creneau({ id_affectation: 2, debut: '2026-11-04T00:00:00', fin: '2026-11-06T00:00:00', statut: 'propose' }),
      ]),
      LUNDI,
    )
    const [a, b] = scene.blocs
    expect(a.z).not.toBeCloseTo(b.z)
  })

  it('garde sur la même piste deux créneaux qui se suivent', () => {
    const scene = disposerPlanning(
      calendrier([
        creneau({ id_affectation: 1, debut: '2026-11-02T00:00:00', fin: '2026-11-04T00:00:00' }),
        creneau({ id_affectation: 2, debut: '2026-11-04T00:00:00', fin: '2026-11-06T00:00:00' }),
      ]),
      LUNDI,
    )
    expect(scene.blocs[0].z).toBeCloseTo(scene.blocs[1].z)
  })

  it('renvoie une scène vide sans créneau', () => {
    const scene = disposerPlanning(calendrier([]), LUNDI)
    expect(scene.blocs).toEqual([])
    expect(scene.lignes).toEqual([])
    expect(scene.profondeur).toBe(0)
  })
})

describe('période', () => {
  it('compte 7 jours pour une semaine et 30 pour novembre', () => {
    expect(joursDeLaPeriode(calendrier([]))).toBe(7)
    expect(joursDeLaPeriode({ ...calendrier([]), du: '2026-11-01T00:00:00', au: '2026-12-01T00:00:00' })).toBe(30)
  })

  it('étend la scène à la durée du mois', () => {
    const mois = { ...calendrier([creneau({ debut: '2026-11-20T00:00:00', fin: '2026-11-22T00:00:00' })]), du: '2026-11-01T00:00:00', au: '2026-12-01T00:00:00' }
    const scene = disposerPlanning(mois, new Date(2026, 10, 1))
    expect(scene.largeur).toBe(30)
    expect(scene.blocs[0].x).toBeCloseTo(20) // du 20 au 22 : centre à 20 jours du 1er
  })

  it('donne à chaque bloc la couleur du thème de son entreprise, sauf une indisponibilité', () => {
    const scene = disposerPlanning(
      calendrier(
        [creneau({ id_affectation: 1, id_entreprise: 1 }), creneau({ id_affectation: 2, id_entreprise: 2, secteur: 'Automobile', id_interimaire: 11, interimaire_nom: 'Zoé' })],
        [{ id_indisponibilite: 3, id_interimaire: 12, interimaire_nom: 'Yann', debut: '2026-11-02T00:00:00', fin: '2026-11-04T00:00:00', motif: null }],
      ),
      LUNDI,
    )
    const couleur = (cle: string) => scene.blocs.find((b) => b.cle === cle)!.couleur
    expect(couleur('a1')).toMatch(/^hsl\(/)
    expect(couleur('a1')).not.toBe(couleur('a2'))
    expect(couleur('i3')).toBeUndefined()
  })
})
