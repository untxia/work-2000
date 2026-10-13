import { describe, expect, it } from 'vitest'
import { calculerInclinaison } from './useInclinaison'

describe('calculerInclinaison', () => {
  const carte = { width: 400, height: 200 }

  it('ne penche pas la carte quand le pointeur est au centre', () => {
    const i = calculerInclinaison(carte, 200, 100)
    expect(i.rx).toBeCloseTo(0)
    expect(i.ry).toBeCloseTo(0)
    expect([i.mx, i.my]).toEqual([50, 50])
  })

  it('penche vers le pointeur : haut-gauche', () => {
    const i = calculerInclinaison(carte, 0, 0)
    expect(i.rx).toBeGreaterThan(0)
    expect(i.ry).toBeLessThan(0)
  })

  it('reste dans les bornes quand le pointeur sort de la carte', () => {
    const i = calculerInclinaison(carte, 9999, -9999)
    expect(Math.abs(i.rx)).toBeLessThanOrEqual(4)
    expect(Math.abs(i.ry)).toBeLessThanOrEqual(6)
    expect([i.mx, i.my]).toEqual([100, 0])
  })

  it('incline à peine une très grande carte', () => {
    const petite = calculerInclinaison({ width: 400, height: 200 }, 0, 0)
    const grande = calculerInclinaison({ width: 400, height: 800 }, 0, 0)
    expect(Math.abs(grande.rx)).toBeLessThan(Math.abs(petite.rx))
  })
})
