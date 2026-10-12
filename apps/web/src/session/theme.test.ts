import { beforeEach, describe, expect, it } from 'vitest'
import { appliquerTheme, choisirTheme, initialiserTheme, lireTheme } from './theme'

describe('thème', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('suit le système par défaut, sans attribut', () => {
    initialiserTheme('')
    expect(lireTheme()).toBe('systeme')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('applique et mémorise le thème choisi', () => {
    choisirTheme('clair')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(lireTheme()).toBe('clair')

    choisirTheme('sombre')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('retire l\'attribut pour revenir au système', () => {
    choisirTheme('sombre')
    choisirTheme('systeme')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('reprend le thème mémorisé au démarrage', () => {
    localStorage.setItem('work2000.theme', 'sombre')
    initialiserTheme('')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('accepte ?theme= dans l\'adresse et ignore une valeur inconnue', () => {
    initialiserTheme('?theme=clair')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    initialiserTheme('?theme=violet')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light') // inchangé, mémorisé
  })

  it('ignore une valeur mémorisée invalide', () => {
    localStorage.setItem('work2000.theme', 'rose')
    expect(lireTheme()).toBe('systeme')
    appliquerTheme('systeme')
  })
})
