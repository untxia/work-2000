import { describe, expect, it } from 'vitest'
import type { Calendrier, Interimaire, Mission } from '../../api/types'
import { calculerNonAssignes } from './nonAssignes'

const interimaire = (id: number, prenom: string, nom: string) => ({ id_interimaire: id, prenom, nom }) as Interimaire
const mission = (id: number, idEntreprise: number, entreprise: string, surcharge: Partial<Mission> = {}) =>
  ({
    id_mission: id,
    id_entreprise: idEntreprise,
    entreprise_nom: entreprise,
    entreprise_secteur: null,
    metier: 'Serveur',
    date_debut: '2026-11-03T08:00:00',
    date_fin: '2026-11-05T17:00:00',
    statut: 'ajoutee',
    ...surcharge,
  }) as Mission

const creneau = (id: number, idMission: number, idInterimaire: number, nom: string, statut: 'valide' | 'propose') => ({
  id_affectation: id,
  id_mission: idMission,
  id_interimaire: idInterimaire,
  interimaire_nom: nom,
  id_entreprise: idMission,
  entreprise: 'Société',
  secteur: null,
  metier: 'Serveur',
  localisation: 'Pau',
  debut: '2026-11-03T08:00:00',
  fin: '2026-11-03T17:00:00',
  statut,
  origine: 'manuel' as const,
})

const calendrier: Calendrier = {
  du: '2026-11-02T00:00:00',
  au: '2026-11-09T00:00:00',
  creneaux: [creneau(1, 1, 1, 'Ana Test', 'valide'), creneau(2, 2, 2, 'Ben Test', 'propose')],
  indisponibilites: [
    {
      id_indisponibilite: 1,
      id_interimaire: 3,
      interimaire_nom: 'Chloé Test',
      debut: '2026-11-05T00:00:00',
      fin: '2026-11-06T00:00:00',
      motif: null,
    },
  ],
}
const agence = [interimaire(1, 'Ana', 'Test'), interimaire(2, 'Ben', 'Test'), interimaire(3, 'Chloé', 'Test'), interimaire(4, 'Dan', 'Test')]

describe('calculerNonAssignes', () => {
  it('liste les intérimaires sans créneau validé, avec la proposition et l’indisponibilité signalées', () => {
    const { interimaires } = calculerNonAssignes(calendrier, agence, [])
    expect(interimaires.map((i) => i.nom)).toEqual(['Ben Test', 'Chloé Test', 'Dan Test'])
    expect(interimaires.find((i) => i.nom === 'Ben Test')?.propose).toBe(true)
    expect(interimaires.find((i) => i.nom === 'Chloé Test')?.indisponible).toBe(true)
    expect(interimaires.find((i) => i.nom === 'Dan Test')).toMatchObject({ propose: false, indisponible: false })
  })

  it('liste les sociétés dont une mission ouverte de la période n’a personne de validé', () => {
    const missions = [
      mission(1, 1, 'Alpha'), // Ana y est validée
      mission(2, 2, 'Bravo'), // seulement une proposition
      mission(3, 3, 'Charlie'), // personne
      mission(4, 3, 'Charlie', { metier: 'Plongeur' }), // deux missions pour la même société
    ]
    const { societes } = calculerNonAssignes(calendrier, agence, missions)
    expect(societes.map((s) => s.nom)).toEqual(['Bravo', 'Charlie'])
    expect(societes[0].missions[0].propose).toBe(true)
    expect(societes[1].missions.map((m) => m.metier)).toEqual(['Serveur', 'Plongeur'])
  })

  it('ignore les missions finies, annulées ou hors de la période', () => {
    const missions = [
      mission(5, 4, 'Delta', { statut: 'finie' }),
      mission(6, 5, 'Echo', { statut: 'annulee' }),
      mission(7, 6, 'Foxtrot', { date_debut: '2026-12-01T08:00:00', date_fin: '2026-12-02T17:00:00' }),
      mission(8, 7, 'Golf', { date_debut: '2026-10-20T08:00:00', date_fin: '2026-11-01T17:00:00' }),
    ]
    expect(calculerNonAssignes(calendrier, agence, missions).societes).toEqual([])
  })
})
