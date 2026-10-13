import { describe, expect, it } from 'vitest'
import type { Apercu } from './chargeurs'
import { essentiel } from './essentiel'

const interimaire: Apercu = {
  titre: 'Nadia Benali',
  sousTitre: 'Intérimaire',
  pastilles: [{ libelle: '✔ Dossier complet', ton: 'ok' }],
  sections: [
    {
      titre: 'Coordonnées',
      lignes: [
        ['Email', 'nadia@exemple.fr'],
        ['Téléphone', '0600000000'],
        ['Ville', 'Pau'],
        ['Canal habituel', 'SMS'],
        ['Permis', 'B'],
        ['Dernier contact', '13/10/2026'],
      ],
    },
    { titre: 'Données sensibles (masquées)', lignes: [['RIB', 'FR76 •••• 1189'], ['Numéro de sécurité sociale', '2 90 •••• 14']] },
    { titre: 'Dossier', elements: ['Pièce manquante : Justificatif de RIB'], vide: '' },
    { titre: 'Missions à venir', elements: ['Boucher · Lafont — 26/10 → 31/10 (Validée)', 'Autre'], vide: '' },
    { titre: 'Indisponibilités', elements: [], vide: 'Aucune' },
  ],
}

describe('essentiel', () => {
  it('garde les lignes les plus utiles et au plus cinq', () => {
    const e = essentiel(interimaire)
    expect(e.lignes).toEqual([
      ['Téléphone', '0600000000'],
      ['Ville', 'Pau'],
      ['Canal habituel', 'SMS'],
      ['Email', 'nadia@exemple.fr'],
    ])
    expect(e.lignes.length).toBeLessThanOrEqual(5)
  })

  it('ne reprend jamais les données sensibles, même masquées', () => {
    const texte = JSON.stringify(essentiel(interimaire))
    expect(texte).not.toContain('FR76')
    expect(texte).not.toContain('sécurité sociale')
  })

  it('met en avant ce qui manque au dossier et la prochaine mission', () => {
    const e = essentiel(interimaire)
    expect(e.attention).toEqual([
      'Pièce manquante : Justificatif de RIB',
      'Prochaine mission : Boucher · Lafont — 26/10 → 31/10 (Validée)',
    ])
  })

  it('résume les compétences d\'un candidat', () => {
    const e = essentiel({
      titre: 'Jean Dupont',
      pastilles: [],
      sections: [
        { titre: 'Profil', lignes: [['Métier', 'Boucher'], ['Intitulé', 'x'], ['Expérience', '5 ans'], ['Disponibilité', 'immédiat']] },
        { titre: 'Compétences', elements: ['A', 'B', 'C', 'D', 'E', 'F'] },
      ],
    })
    expect(e.lignes).toEqual([['Métier', 'Boucher'], ['Expérience', '5 ans'], ['Disponibilité', 'immédiat']])
    expect(e.attention).toEqual(['Compétences : A, B, C, D (+2)'])
  })

  it('ignore une ligne sans valeur', () => {
    const e = essentiel({ titre: 'X', pastilles: [], sections: [{ titre: 'Coordonnées', lignes: [['Téléphone', '—'], ['Ville', 'Pau']] }] })
    expect(e.lignes).toEqual([['Ville', 'Pau']])
  })
})
