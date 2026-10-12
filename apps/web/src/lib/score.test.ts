import { describe, expect, it } from 'vitest'
import { formatScore } from './format'
import { niveauScore } from './score'

describe('niveauScore', () => {
  it('suit les seuils de la charte : 80 et 60', () => {
    expect(niveauScore(100).niveau).toBe('eleve')
    expect(niveauScore(80).niveau).toBe('eleve')
    expect(niveauScore(79.9).niveau).toBe('moyen')
    expect(niveauScore(60).niveau).toBe('moyen')
    expect(niveauScore(59.9).niveau).toBe('faible')
  })

  it('ajoute toujours une icône et un libellé à la couleur', () => {
    for (const s of [0, 65, 90]) {
      const { icone, libelle } = niveauScore(s)
      expect(icone).not.toBe('')
      expect(libelle).not.toBe('')
    }
  })
})

describe('formatScore', () => {
  it('affiche une décimale avec une virgule', () => {
    expect(formatScore(86)).toBe('86,0')
    expect(formatScore(72.25)).toBe('72,3')
  })
})
