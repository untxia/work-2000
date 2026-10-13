import { beforeEach, describe, expect, it } from 'vitest'
import {
  IMAGE_PAR_DEFAUT,
  appliquerFond,
  choisirFond,
  dimensionsReduites,
  initialiserFond,
  lireModeFond,
  supprimerPhoto,
} from './fond'

describe('fond', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-fond')
    document.documentElement.style.removeProperty('--fond-image')
  })

  it('montre l\'illustration par défaut', () => {
    initialiserFond()
    expect(lireModeFond()).toBe('illustration')
    expect(document.documentElement.getAttribute('data-fond')).toBe('illustration')
    expect(document.documentElement.style.getPropertyValue('--fond-image')).toContain(IMAGE_PAR_DEFAUT)
  })

  it('se coupe et se rappelle du choix', () => {
    choisirFond('aucun')
    expect(document.documentElement.hasAttribute('data-fond')).toBe(false)
    expect(lireModeFond()).toBe('aucun')
    expect(document.documentElement.style.getPropertyValue('--fond-image')).toBe('')
  })

  it('utilise la photo enregistrée', () => {
    localStorage.setItem('work2000.fond.photo', 'data:image/jpeg;base64,AAAA')
    choisirFond('photo')
    expect(document.documentElement.getAttribute('data-fond')).toBe('photo')
    expect(document.documentElement.style.getPropertyValue('--fond-image')).toContain('data:image/jpeg;base64,AAAA')
  })

  it('revient à l\'illustration si « photo » est choisi sans photo', () => {
    localStorage.setItem('work2000.fond', 'photo')
    expect(lireModeFond()).toBe('illustration')
  })

  it('supprime la photo et revient à l\'illustration', () => {
    localStorage.setItem('work2000.fond.photo', 'data:image/jpeg;base64,AAAA')
    choisirFond('photo')
    supprimerPhoto()
    expect(localStorage.getItem('work2000.fond.photo')).toBeNull()
    expect(lireModeFond()).toBe('illustration')
  })

  it('s\'applique à un élément donné', () => {
    const el = document.createElement('div')
    appliquerFond('illustration', el)
    expect(el.getAttribute('data-fond')).toBe('illustration')
  })
})

describe('dimensionsReduites', () => {
  it('ne touche pas une image déjà assez petite', () => {
    expect(dimensionsReduites(800, 600)).toEqual({ largeur: 800, hauteur: 600 })
  })

  it('réduit une grande photo en gardant ses proportions', () => {
    expect(dimensionsReduites(4000, 3000)).toEqual({ largeur: 1600, hauteur: 1200 })
    expect(dimensionsReduites(3000, 6000, 1500)).toEqual({ largeur: 750, hauteur: 1500 })
  })
})
