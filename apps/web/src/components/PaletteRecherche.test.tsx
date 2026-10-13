import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { PaletteRecherche } from './PaletteRecherche'

beforeAll(() => {
  // jsdom ne connaît pas <dialog>.showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
})

function reponse(chemin: string) {
  if (chemin.includes('/interimaires')) {
    return [{ id_interimaire: 7, prenom: 'Marc', nom: 'Lacaze', localisation: 'Pau' }]
  }
  if (chemin.includes('/entreprises-utilisatrices')) return [{ id_entreprise: 3, nom: 'Garage Moulin', secteur: 'Auto' }]
  return []
}

function monter(admin = false) {
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<PaletteRecherche admin={admin} onFermer={() => undefined} />} />
        <Route path="/interimaires/:id" element={<p>Fiche intérimaire</p>} />
        <Route path="/planning" element={<p>Écran planning</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('PaletteRecherche', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => ({
        ok: true,
        status: 200,
        json: async () => reponse(new URL(url, 'http://x').pathname),
      })),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('liste les écrans et masque ceux réservés aux administrateurs', () => {
    monter(false)
    expect(screen.getByRole('option', { name: /Planning/ })).toBeTruthy()
    expect(screen.queryByRole('option', { name: /Utilisateurs/ })).toBeNull()
  })

  it('ouvre un écran avec Entrée', () => {
    monter()
    const champ = screen.getByRole('combobox')
    fireEvent.change(champ, { target: { value: 'plan' } })
    fireEvent.keyDown(champ, { key: 'Enter' })
    expect(screen.getByText('Écran planning')).toBeTruthy()
  })

  it('trouve une fiche en tapant un nom', async () => {
    monter()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'lacaze' } })
    const fiche = await waitFor(() => screen.getByRole('option', { name: /Marc Lacaze/ }), { timeout: 2000 })
    fireEvent.click(fiche)
    expect(screen.getByText('Fiche intérimaire')).toBeTruthy()
  })
})
