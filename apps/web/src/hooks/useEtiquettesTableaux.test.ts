import { describe, expect, it } from 'vitest'
import { etiqueterTableaux } from './useEtiquettesTableaux'

function tableau(html: string): HTMLElement {
  const racine = document.createElement('div')
  racine.innerHTML = html
  return racine
}

describe('etiqueterTableaux', () => {
  it('recopie l\'intitulé de chaque colonne sur les cellules', () => {
    const racine = tableau(`
      <table>
        <thead><tr><th>Nom</th><th>Ville</th></tr></thead>
        <tbody><tr><td>Jean Dupont</td><td>Pau</td></tr><tr><td>Sara Martin</td><td>Tarbes</td></tr></tbody>
      </table>`)
    etiqueterTableaux(racine)
    const cellules = [...racine.querySelectorAll('td')].map((td) => td.dataset.label)
    expect(cellules).toEqual(['Nom', 'Ville', 'Nom', 'Ville'])
  })

  it('laisse sans intitulé la colonne dont l\'en-tête est masquée', () => {
    const racine = tableau(`
      <table>
        <thead><tr><th>Nom</th><th><span class="sr-only">Actions</span></th></tr></thead>
        <tbody><tr><td>Jean</td><td><button>Modifier</button></td></tr></tbody>
      </table>`)
    etiqueterTableaux(racine)
    const [nom, actions] = [...racine.querySelectorAll('td')]
    expect(nom.dataset.label).toBe('Nom')
    expect(actions.dataset.label).toBeUndefined()
  })
})
