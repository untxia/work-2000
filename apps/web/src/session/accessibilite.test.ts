import { beforeEach, describe, expect, it } from 'vitest'
import {
  appliquerPreference,
  choisirPreference,
  initialiserAccessibilite,
  lirePreference,
  mouvementReduit,
} from './accessibilite'

describe('accessibilité', () => {
  beforeEach(() => {
    localStorage.clear()
    for (const attribut of ['data-taille', 'data-contraste', 'data-mouvement', 'data-espacement']) {
      document.documentElement.removeAttribute(attribut)
    }
  })

  it('part des valeurs par défaut, sans attribut', () => {
    initialiserAccessibilite()
    expect(lirePreference('taille')).toBe('normale')
    expect(document.documentElement.hasAttribute('data-taille')).toBe(false)
  })

  it('applique et mémorise un choix', () => {
    choisirPreference('taille', 'grande')
    expect(document.documentElement.getAttribute('data-taille')).toBe('grande')
    expect(lirePreference('taille')).toBe('grande')

    initialiserAccessibilite()
    expect(document.documentElement.getAttribute('data-taille')).toBe('grande')
  })

  it('retire l\'attribut en revenant à la valeur par défaut', () => {
    choisirPreference('contraste', 'eleve')
    choisirPreference('contraste', 'normal')
    expect(document.documentElement.hasAttribute('data-contraste')).toBe(false)
  })

  it('ignore une valeur mémorisée devenue inconnue', () => {
    localStorage.setItem('work2000.taille', 'gigantesque')
    expect(lirePreference('taille')).toBe('normale')
  })

  it('s\'applique à un élément donné', () => {
    const el = document.createElement('div')
    appliquerPreference('espacement', 'large', el)
    expect(el.getAttribute('data-espacement')).toBe('large')
  })

  it('coupe le mouvement sur choix explicite', () => {
    expect(mouvementReduit()).toBe(false)
    choisirPreference('mouvement', 'reduit')
    expect(mouvementReduit()).toBe(true)
  })
})
