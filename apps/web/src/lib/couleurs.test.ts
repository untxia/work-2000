import { describe, expect, it } from 'vitest'
import { couleurPersonne, couleurTheme, degradePersonne, styleCouleur, teintePersonne, themeDe } from './couleurs'

describe('couleurs des thèmes de société', () => {
  it('donne la même couleur aux secteurs d\u2019un même thème, sans tenir compte des accents ni de la casse', () => {
    expect(couleurTheme('Boucherie')).toBe(couleurTheme('Alimentaire'))
    expect(couleurTheme('BOUCHERIE-charcuterie')).toBe(couleurTheme('boucherie'))
    expect(couleurTheme('Électricité')).toBe(couleurTheme('electricien'))
    expect(themeDe('Maçonnerie').nom).toBe('Maçonnerie et bâtiment')
    expect(themeDe('BTP').nom).toBe('Maçonnerie et bâtiment')
  })

  it('sépare les thèmes courants d\u2019au moins 20 degrés de teinte', () => {
    const secteurs = ['Boucherie', 'Maçonnerie', 'Électricité', 'Charpente', 'Agriculture', 'Santé', 'Plomberie',
      'Automobile', 'Transport', 'Industrie', 'Peinture', 'Restauration']
    const teintes = secteurs.map((s) => themeDe(s).teinte).sort((x, y) => x - y)
    for (let i = 1; i < teintes.length; i++) expect(teintes[i] - teintes[i - 1]).toBeGreaterThanOrEqual(20)
    expect(360 - teintes[teintes.length - 1] + teintes[0]).toBeGreaterThanOrEqual(20)
  })

  it('calcule une couleur stable pour un secteur inconnu, et la nomme comme le secteur', () => {
    expect(themeDe('Cinéma').nom).toBe('Cinéma')
    expect(couleurTheme('Cinéma')).toBe(couleurTheme('cinema'))
    expect(couleurTheme('Cinéma')).not.toBe(couleurTheme('Boucherie'))
  })

  it('grise une société sans secteur', () => {
    for (const vide of [null, undefined, '', '  ']) expect(couleurTheme(vide)).toBe('hsl(220 10% 55%)')
    expect(themeDe(null).nom).toBe('Sans secteur')
  })

  it('donne une couleur CSS valide et une variable prête à poser', () => {
    expect(couleurTheme('Boucherie')).toMatch(/^hsl\(\d+ 68% 48%\)$/)
    expect(styleCouleur('Boucherie')).toEqual({ '--couleur': couleurTheme('Boucherie') })
  })
})

describe('couleurs des personnes', () => {
  it('donne une teinte différente à cinquante intérimaires, et aux candidats d\u2019autres teintes', () => {
    const teintes = Array.from({ length: 50 }, (_, i) => Math.round(teintePersonne(`interimaire:${i + 1}`)))
    expect(new Set(teintes).size).toBe(50)
    expect(teintePersonne('candidat:1')).not.toBe(teintePersonne('interimaire:1'))
  })

  it('est stable, et sépare les identifiants consécutifs', () => {
    expect(couleurPersonne('candidat:8')).toBe(couleurPersonne('candidat:8'))
    for (let i = 1; i < 40; i++) {
      const ecart = Math.abs(teintePersonne(`candidat:${i}`) - teintePersonne(`candidat:${i + 1}`))
      expect(Math.min(ecart, 360 - ecart)).toBeGreaterThan(40)
    }
  })

  it('retombe sur le texte quand la clé n\u2019est pas un identifiant', () => {
    expect(teintePersonne('Nadia Benali')).toBe(teintePersonne('Nadia Benali'))
    expect(degradePersonne('candidat:3')).toMatch(/^linear-gradient\(145deg, hsl\(/)
  })
})
