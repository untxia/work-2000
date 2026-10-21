import { describe, expect, it } from 'vitest'
import type { Calendrier } from '../api/types'
import { planningEnCsv } from './exportPlanning'

const calendrier: Calendrier = {
  du: '2026-10-01T00:00:00',
  au: '2026-11-01T00:00:00',
  creneaux: [
    {
      id_affectation: 1,
      id_mission: 2,
      id_interimaire: 3,
      interimaire_nom: 'Marc Lacaze',
      id_entreprise: 4,
      entreprise: 'Café "des Arts"',
      secteur: 'Restauration',
      metier: 'Serveur',
      localisation: 'Pau',
      debut: '2026-10-16T10:00:00',
      fin: '2026-10-16T22:00:00',
      statut: 'valide',
      origine: 'manuel',
    },
  ],
  indisponibilites: [
    {
      id_indisponibilite: 1,
      id_interimaire: 3,
      interimaire_nom: 'Marc Lacaze',
      debut: '2026-10-20T00:00:00',
      fin: '2026-10-21T00:00:00',
      motif: 'Congés; été',
    },
  ],
}

describe('planningEnCsv', () => {
  const lignes = planningEnCsv(calendrier).split('\r\n')

  it('commence par le BOM et l’en-tête', () => {
    expect(lignes[0]).toBe('﻿Début;Fin;Personne;Type;Métier;Entreprise;Lieu;Statut')
  })

  it('écrit une ligne par créneau, avec les guillemets protégés', () => {
    expect(lignes[1]).toBe('2026-10-16 10:00;2026-10-16 22:00;Marc Lacaze;Mission;Serveur;"Café ""des Arts""";Pau;Validée')
  })

  it('ajoute les indisponibilités et protège le séparateur', () => {
    expect(lignes[2]).toBe('2026-10-20 00:00;2026-10-21 00:00;Marc Lacaze;Indisponibilité;"Congés; été";;;')
  })
})
