import { describe, expect, it } from 'vitest'
import { couleurEntreprise, styleCouleur, teinteEntreprise } from './couleurs'

describe('couleurs des entreprises', () => {
  it('est stable : même identifiant, même couleur', () => {
    expect(couleurEntreprise(7)).toBe(couleurEntreprise(7))
  })

  it('sépare les entreprises voisines d\u2019au moins 40 degrés de teinte', () => {
    for (let i = 1; i < 30; i++) {
      const ecart = Math.abs(teinteEntreprise(i) - teinteEntreprise(i + 1))
      const circulaire = Math.min(ecart, 360 - ecart)
      expect(circulaire).toBeGreaterThan(40)
    }
  })

  it('donne une couleur CSS valide et une variable prête à poser', () => {
    expect(couleurEntreprise(1)).toMatch(/^hsl\(\d+ 68% 48%\)$/)
    expect(styleCouleur(1)).toEqual({ '--couleur': couleurEntreprise(1) })
  })

  it('reste dans [0, 360[', () => {
    for (const id of [0, 1, 2, 99, 12345]) {
      expect(teinteEntreprise(id)).toBeGreaterThanOrEqual(0)
      expect(teinteEntreprise(id)).toBeLessThan(360)
    }
  })
})
