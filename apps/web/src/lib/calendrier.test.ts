import { describe, expect, it } from 'vitest'
import {
  ajouterJours,
  ajouterMois,
  couvreJour,
  debutDuMois,
  joursDeLaSemaine,
  joursDuMois,
  lundiDe,
  horaireDuJour,
  memeJour,
  versIsoLocal,
} from './calendrier'

describe('lundiDe', () => {
  it('ramène un mercredi au lundi précédent', () => {
    expect(versIsoLocal(lundiDe(new Date(2026, 10, 4, 15, 30)))).toBe('2026-11-02T00:00:00')
  })

  it('garde un lundi tel quel et ramène un dimanche au lundi de sa semaine', () => {
    expect(versIsoLocal(lundiDe(new Date(2026, 10, 2)))).toBe('2026-11-02T00:00:00')
    expect(versIsoLocal(lundiDe(new Date(2026, 10, 8)))).toBe('2026-11-02T00:00:00')
  })
})

describe('joursDeLaSemaine', () => {
  it('donne sept jours consécutifs, du lundi au dimanche', () => {
    const jours = joursDeLaSemaine(new Date(2026, 9, 26)).map(versIsoLocal)
    expect(jours[0]).toBe('2026-10-26T00:00:00')
    expect(jours[6]).toBe('2026-11-01T00:00:00')
  })

  it('traverse le changement d\'heure sans décaler les jours', () => {
    // fin octobre 2026 : passage à l'heure d'hiver le dimanche 25
    expect(versIsoLocal(ajouterJours(new Date(2026, 9, 24), 2))).toBe('2026-10-26T00:00:00')
  })
})

describe('couvreJour', () => {
  const jour = new Date(2026, 10, 3)

  it('inclut un créneau qui commence ou finit dans la journée', () => {
    expect(couvreJour('2026-11-03T08:00:00', '2026-11-03T17:00:00', jour)).toBe(true)
    expect(couvreJour('2026-11-02T08:00:00', '2026-11-03T12:00:00', jour)).toBe(true)
  })

  it('exclut un créneau qui finit à minuit pile ou commence le lendemain', () => {
    expect(couvreJour('2026-11-02T08:00:00', '2026-11-03T00:00:00', jour)).toBe(false)
    expect(couvreJour('2026-11-04T00:00:00', '2026-11-05T00:00:00', jour)).toBe(false)
  })
})

describe('mois', () => {
  it('ramène au premier du mois et change de mois, y compris d\'année', () => {
    expect(versIsoLocal(debutDuMois(new Date(2026, 10, 17, 14)))).toBe('2026-11-01T00:00:00')
    expect(versIsoLocal(ajouterMois(new Date(2026, 10, 17), 1))).toBe('2026-12-01T00:00:00')
    expect(versIsoLocal(ajouterMois(new Date(2026, 0, 31), -1))).toBe('2025-12-01T00:00:00')
  })

  it('compte les jours du mois (novembre 30, février 2028 29)', () => {
    expect(joursDuMois(new Date(2026, 10, 1))).toHaveLength(30)
    expect(joursDuMois(new Date(2028, 1, 1))).toHaveLength(29)
    expect(joursDuMois(new Date(2026, 9, 1))).toHaveLength(31) // octobre, changement d\'heure compris
  })

  it('compare deux dates par jour', () => {
    expect(memeJour(new Date(2026, 10, 3, 8), new Date(2026, 10, 3, 23))).toBe(true)
    expect(memeJour(new Date(2026, 10, 3), new Date(2026, 10, 4))).toBe(false)
  })
})

describe('horaireDuJour', () => {
  const jour = (j: number) => new Date(2026, 10, j)

  it('donne l\u2019horaire complet d\u2019un créneau d\u2019une seule journée', () => {
    expect(horaireDuJour('2026-11-03T08:00:00', '2026-11-03T17:30:00', jour(3))).toBe('08:00 – 17:30')
  })

  it('distingue premier jour, jours du milieu et dernier jour d\u2019un créneau long', () => {
    const [d, f] = ['2026-11-02T08:00:00', '2026-11-06T17:00:00']
    expect(horaireDuJour(d, f, jour(2))).toBe('dès 08:00')
    expect(horaireDuJour(d, f, jour(4))).toBe('toute la journée')
    expect(horaireDuJour(d, f, jour(6))).toBe("jusqu'à 17:00")
  })
})
