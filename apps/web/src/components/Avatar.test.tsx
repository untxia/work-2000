import { describe, expect, it } from 'vitest'
import { initiales } from './Avatar'

describe('initiales', () => {
  it('prend la première lettre du premier et du dernier mot', () => {
    expect(initiales('Nadia Benali')).toBe('NB')
    expect(initiales('  jean  marc  Lacaze ')).toBe('JL')
  })

  it('gère un nom seul ou vide', () => {
    expect(initiales('Prince')).toBe('P')
    expect(initiales('   ')).toBe('?')
  })
})
