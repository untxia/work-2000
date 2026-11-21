import { describe, expect, it } from 'vitest'
import { banderoleDe, paques, saisonDu, SAISONS } from './saisons'

const jour = (annee: number, mois: number, j: number) => new Date(annee, mois - 1, j)

describe('paques', () => {
  it('calcule le dimanche de Pâques', () => {
    expect(paques(2026)).toEqual(jour(2026, 4, 5))
    expect(paques(2027)).toEqual(jour(2027, 3, 28))
    expect(paques(2025)).toEqual(jour(2025, 4, 20))
    expect(paques(2024)).toEqual(jour(2024, 3, 31))
  })
})

describe('saisonDu', () => {
  it('donne un décor à chaque mois de l\'année', () => {
    const attendu = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre']
    // le 20 de chaque mois, en 2026 : loin de Pâques (5 avril)
    attendu.forEach((cle, mois) => expect(saisonDu(jour(2026, mois + 1, 20)).cle).toBe(cle))
  })

  it('met Noël dès le 1er décembre et la nouvelle année dès le 1er janvier', () => {
    expect(saisonDu(jour(2026, 12, 1)).cle).toBe('decembre')
    expect(saisonDu(jour(2027, 1, 1)).cle).toBe('janvier')
  })

  it('met Pâques à la place du mois, la semaine qui précède et le lundi qui suit', () => {
    expect(saisonDu(jour(2026, 3, 29)).cle).toBe('paques') // une semaine avant, encore en mars
    expect(saisonDu(jour(2026, 4, 5)).cle).toBe('paques')
    expect(saisonDu(jour(2026, 4, 6)).cle).toBe('paques') // lundi de Pâques
    expect(saisonDu(jour(2026, 3, 28)).cle).toBe('mars')
    expect(saisonDu(jour(2026, 4, 7)).cle).toBe('avril')
  })
})

describe('banderoleDe', () => {
  it('met l\'année dans les vœux de janvier', () => {
    expect(banderoleDe(SAISONS.janvier, jour(2027, 1, 3))).toBe('Bonne année 2027 ! Tous nos meilleurs vœux')
    expect(banderoleDe(SAISONS.novembre, jour(2026, 11, 3))).toBe('Movember : agissons pour la santé des hommes')
  })
})
