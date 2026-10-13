import { beforeEach, describe, expect, it } from 'vitest'
import { appliquerRelief, choisirRelief, initialiserRelief, reliefActif } from './relief'

describe('relief', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-relief')
  })

  it('est actif par défaut', () => {
    initialiserRelief()
    expect(reliefActif()).toBe(true)
    expect(document.documentElement.getAttribute('data-relief')).toBe('on')
  })

  it('se coupe et se rappelle du choix', () => {
    choisirRelief(false)
    expect(document.documentElement.hasAttribute('data-relief')).toBe(false)
    expect(reliefActif()).toBe(false)

    initialiserRelief()
    expect(document.documentElement.hasAttribute('data-relief')).toBe(false)

    choisirRelief(true)
    expect(document.documentElement.getAttribute('data-relief')).toBe('on')
  })

  it('s\'applique à un élément donné', () => {
    const el = document.createElement('div')
    appliquerRelief(true, el)
    expect(el.getAttribute('data-relief')).toBe('on')
    appliquerRelief(false, el)
    expect(el.hasAttribute('data-relief')).toBe(false)
  })
})
