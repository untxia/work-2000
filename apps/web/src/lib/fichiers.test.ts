import { describe, expect, it } from 'vitest'
import { formaterTaille, problemeDeFichier, TAILLE_MAX_FICHIER } from './fichiers'

describe('problemeDeFichier', () => {
  it('accepte un PDF, un JPEG et un PNG de taille raisonnable', () => {
    for (const type of ['application/pdf', 'image/jpeg', 'image/png']) {
      expect(problemeDeFichier({ size: 1000, type })).toBeNull()
    }
  })

  it('refuse un fichier vide, trop gros ou d\'un autre format', () => {
    expect(problemeDeFichier({ size: 0, type: 'application/pdf' })).toMatch(/vide/)
    expect(problemeDeFichier({ size: TAILLE_MAX_FICHIER + 1, type: 'application/pdf' })).toMatch(/3 Mo/)
    expect(problemeDeFichier({ size: 10, type: 'text/html' })).toMatch(/Format refusé/)
  })
})

describe('formaterTaille', () => {
  it('écrit les tailles en Ko puis en Mo', () => {
    expect(formaterTaille(100)).toBe('1 Ko')
    expect(formaterTaille(230 * 1024)).toBe('230 Ko')
    expect(formaterTaille(1.5 * 1024 * 1024)).toBe('1,5 Mo')
  })
})
