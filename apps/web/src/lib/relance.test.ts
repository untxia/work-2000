import { describe, expect, it } from 'vitest'
import { aRelancer, joursDepuisEnvoi } from './relance'

const maintenant = new Date(2026, 9, 13, 12, 0, 0)
const il_y_a = (jours: number) => new Date(2026, 9, 13 - jours, 12, 0, 0).toISOString()

describe('relance', () => {
  it('compte les jours depuis l’envoi', () => {
    expect(joursDepuisEnvoi({ envoye_le: il_y_a(4) }, maintenant)).toBe(4)
    expect(joursDepuisEnvoi({ envoye_le: null }, maintenant)).toBeNull()
  })

  it('relance un message envoyé sans réponse depuis trois jours', () => {
    expect(aRelancer({ statut: 'envoye', envoye_le: il_y_a(3), reponse_le: null }, maintenant)).toBe(true)
    expect(aRelancer({ statut: 'envoye', envoye_le: il_y_a(2), reponse_le: null }, maintenant)).toBe(false)
  })

  it('ne relance pas un message qui a une réponse ou qui n’est pas parti', () => {
    expect(aRelancer({ statut: 'envoye', envoye_le: il_y_a(10), reponse_le: il_y_a(1) }, maintenant)).toBe(false)
    expect(aRelancer({ statut: 'echec', envoye_le: null, reponse_le: null }, maintenant)).toBe(false)
  })
})
