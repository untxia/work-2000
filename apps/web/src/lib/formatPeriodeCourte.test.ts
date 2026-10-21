import { describe, expect, it } from 'vitest'
import { formatPeriodeCourte } from './format'

const maintenant = new Date(2026, 9, 21)

describe('formatPeriodeCourte', () => {
  it('écrit la période sans l’année quand elle est dans l’année en cours', () => {
    expect(formatPeriodeCourte('2026-10-06T07:00:00', '2026-10-10T09:00:00', maintenant)).toBe('06/10 07:00 → 10/10 09:00')
  })

  it('garde l’année dès qu’une des dates est dans une autre année', () => {
    expect(formatPeriodeCourte('2026-12-30T07:00:00', '2027-01-02T09:00:00', maintenant)).toBe('30/12/2026 07:00 → 02/01/2027 09:00')
    expect(formatPeriodeCourte('2027-03-01T08:00:00', '2027-03-02T17:00:00', maintenant)).toContain('2027')
  })
})
