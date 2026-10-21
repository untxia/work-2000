import { describe, expect, it } from 'vitest'
import { bornesAbsence, bornesDuCreneau, dureeMinutes, formaterDuree, heureEnMinutes, semaineDe } from './creneaux'

describe('heureEnMinutes', () => {
  it('lit une heure valide et refuse le reste', () => {
    expect(heureEnMinutes('08:30')).toBe(510)
    expect(heureEnMinutes('0:05')).toBe(5)
    expect(heureEnMinutes('24:00')).toBeNull()
    expect(heureEnMinutes('12:60')).toBeNull()
    expect(heureEnMinutes('')).toBeNull()
  })
})

describe('dureeMinutes', () => {
  it('compte la durée travaillée, pause déduite', () => {
    expect(dureeMinutes('00:00', '12:00', 0)).toBe(720)
    expect(dureeMinutes('08:00', '17:00', 60)).toBe(480)
  })

  it('traite une fin avant le début comme le lendemain (travail de nuit)', () => {
    expect(dureeMinutes('22:00', '06:00', 0)).toBe(480)
    expect(dureeMinutes('08:00', '08:00', 0)).toBe(1440) // même heure : vingt-quatre heures
  })

  it('refuse une heure invalide ou une pause aussi longue que le créneau', () => {
    expect(dureeMinutes('x', '12:00', 0)).toBeNull()
    expect(dureeMinutes('08:00', '09:00', 60)).toBeNull()
    expect(dureeMinutes('08:00', '09:00', -5)).toBeNull()
  })
})

describe('formaterDuree', () => {
  it('écrit la durée en toutes lettres', () => {
    expect(formaterDuree(720)).toBe('12 h')
    expect(formaterDuree(450)).toBe('7 h 30')
    expect(formaterDuree(485)).toBe('8 h 05')
    expect(formaterDuree(45)).toBe('45 min')
  })
})

describe('bornesDuCreneau', () => {
  const mardi = new Date(2026, 9, 27)

  it('donne les dates ISO locales du jour', () => {
    expect(bornesDuCreneau(mardi, '08:00', '17:30')).toEqual({ debut: '2026-10-27T08:00:00', fin: '2026-10-27T17:30:00' })
  })

  it('finit le lendemain quand la fin n’est pas après le début', () => {
    expect(bornesDuCreneau(mardi, '22:00', '06:00')).toEqual({ debut: '2026-10-27T22:00:00', fin: '2026-10-28T06:00:00' })
  })
})

describe('semaineDe', () => {
  it('donne le lundi au dimanche de la semaine du jour', () => {
    const jours = semaineDe(new Date(2026, 9, 27)) // mardi 27 octobre 2026
    expect(jours).toHaveLength(7)
    expect(jours[0].getDate()).toBe(26)
    expect(jours[6].getDate()).toBe(1)
    expect(jours[6].getMonth()).toBe(10) // dimanche 1er novembre
  })
})

describe('bornesAbsence', () => {
  const lundi = new Date(2026, 9, 26)
  const mercredi = new Date(2026, 9, 28)

  it('couvre les journées entières, de minuit à minuit', () => {
    expect(bornesAbsence(lundi, mercredi, true, '', '')).toEqual({ debut: '2026-10-26T00:00:00', fin: '2026-10-29T00:00:00' })
  })

  it('prend les heures données sinon', () => {
    expect(bornesAbsence(lundi, lundi, false, '09:00', '12:30')).toEqual({ debut: '2026-10-26T09:00:00', fin: '2026-10-26T12:30:00' })
  })
})
