import { afterEach, describe, expect, it } from 'vitest'
import { choisirTeinteEntreprise, couleurEntreprise, couleurPersonne, degradePersonne, styleCouleur, teinteEntreprise, teintePersonne } from './couleurs'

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

describe('couleurs des personnes', () => {
  it('donne une teinte différente à cinquante intérimaires, et aux candidats d\u2019autres teintes', () => {
    const teintes = Array.from({ length: 50 }, (_, i) => Math.round(teintePersonne(`interimaire:${i + 1}`)))
    expect(new Set(teintes).size).toBe(50)
    expect(teintePersonne('candidat:1')).not.toBe(teintePersonne('interimaire:1'))
  })

  it('est stable, et sépare les identifiants consécutifs', () => {
    expect(couleurPersonne('candidat:8')).toBe(couleurPersonne('candidat:8'))
    for (let i = 1; i < 40; i++) {
      const ecart = Math.abs(teintePersonne(`candidat:${i}`) - teintePersonne(`candidat:${i + 1}`))
      expect(Math.min(ecart, 360 - ecart)).toBeGreaterThan(40)
    }
  })

  it('retombe sur le texte quand la clé n\u2019est pas un identifiant', () => {
    expect(teintePersonne('Nadia Benali')).toBe(teintePersonne('Nadia Benali'))
    expect(degradePersonne('candidat:3')).toMatch(/^linear-gradient\(145deg, hsl\(/)
  })
})

describe('couleur choisie à la main', () => {
  afterEach(() => {
    choisirTeinteEntreprise(42, null)
  })

  it('remplace la couleur automatique puis la rend', () => {
    const automatique = teinteEntreprise(42)
    choisirTeinteEntreprise(42, 90)
    expect(teinteEntreprise(42)).toBe(90)
    expect(teinteEntreprise(41)).not.toBe(90)
    choisirTeinteEntreprise(42, null)
    expect(teinteEntreprise(42)).toBe(automatique)
  })
})
