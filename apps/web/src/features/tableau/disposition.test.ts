import { beforeEach, describe, expect, it } from 'vitest'
import { BLOCS, deplacer, enregistrerDisposition, lireDisposition } from './disposition'

describe('disposition du tableau de bord', () => {
  beforeEach(() => localStorage.clear())

  it('montre tous les blocs par défaut', () => {
    expect(lireDisposition().map((b) => b.id)).toEqual(BLOCS.map((b) => b.id))
    expect(lireDisposition().every((b) => b.visible)).toBe(true)
  })

  it('retrouve le réglage enregistré, ignore les blocs inconnus et ajoute les nouveaux', () => {
    localStorage.setItem(
      'work2000.tableau.blocs',
      JSON.stringify([{ id: 'echeances', visible: false }, { id: 'disparu', visible: true }]),
    )
    const lu = lireDisposition()
    expect(lu[0]).toEqual({ id: 'echeances', visible: false })
    expect(lu.map((b) => b.id)).not.toContain('disparu')
    expect(lu).toHaveLength(BLOCS.length)
  })

  it('résiste à un contenu illisible', () => {
    localStorage.setItem('work2000.tableau.blocs', '{pas du json')
    expect(lireDisposition()).toHaveLength(BLOCS.length)
  })

  it('déplace un bloc sans sortir de la liste', () => {
    const base = lireDisposition()
    expect(deplacer(base, 'a-traiter', -1)).toBe(base)
    expect(deplacer(base, 'a-traiter', 1)[1].id).toBe('a-traiter')
    enregistrerDisposition(deplacer(base, 'a-traiter', 1))
    expect(lireDisposition()[1].id).toBe('a-traiter')
  })
})
