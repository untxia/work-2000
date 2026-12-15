import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUCUN_SIGNALEMENT } from '../api/signalements'
import { BarreSelection } from './BarreSelection'
import { CentreNotifications } from './CentreNotifications'
import { VisiteGuidee, visiteAFaire } from './VisiteGuidee'
import { VuesEnregistrees } from './VuesEnregistrees'

beforeAll(() => {
  // jsdom ne connaît pas <dialog>.showModal
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
})

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('BarreSelection', () => {
  it('reste cachée sans sélection', () => {
    const { container } = render(<BarreSelection nombre={0} pluriel="candidat(s)" onExporter={vi.fn()} onVider={vi.fn()} />)
    expect(container.textContent).toBe('')
  })

  it('compte la sélection et propose les actions', () => {
    const exporter = vi.fn()
    const message = vi.fn()
    render(<BarreSelection nombre={3} pluriel="candidat(s)" onExporter={exporter} onMessage={message} onVider={vi.fn()} />)
    expect(screen.getByText('3 candidat(s) sélectionnés')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Exporter (Excel)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer un message' }))
    expect(exporter).toHaveBeenCalled()
    expect(message).toHaveBeenCalled()
  })
})

describe('VuesEnregistrees', () => {
  it('enregistre la recherche en cours, la rappelle et la supprime', () => {
    const appliquer = vi.fn()
    const { rerender } = render(<VuesEnregistrees liste="candidats" recherche="soudeur pau" onAppliquer={appliquer} />)
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer « soudeur pau »/ }))

    rerender(<VuesEnregistrees liste="candidats" recherche="" onAppliquer={appliquer} />)
    fireEvent.click(screen.getByRole('button', { name: 'soudeur pau' }))
    expect(appliquer).toHaveBeenCalledWith('soudeur pau')

    fireEvent.click(screen.getByRole('button', { name: /Supprimer la vue/ }))
    expect(screen.queryByRole('button', { name: 'soudeur pau' })).toBeNull()
  })

  it('garde les vues propres à chaque liste', () => {
    localStorage.setItem('work2000.vues.candidats', JSON.stringify(['soudeur']))
    render(<VuesEnregistrees liste="interimaires" recherche="" onAppliquer={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'soudeur' })).toBeNull()
  })
})

describe('CentreNotifications', () => {
  const vide = {
    propositions: [], messages: [], echeances: [], relances: [],
    signalements: AUCUN_SIGNALEMENT, nombreDeSignalements: 0, veille: [], demandes: 0, heuresAValider: 0, retards: [],
  }

  it('dit qu’il n’y a rien à traiter', () => {
    render(
      <MemoryRouter>
        <CentreNotifications donnees={vide} />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: /rien à traiter/ }))
    expect(screen.getByText(/Rien à traiter pour le moment/)).toBeTruthy()
  })

  it('totalise les rubriques et donne le chemin pour les traiter', () => {
    const relance = { id_message: 1, destinataire_nom: 'Ana Test' } as never
    render(
      <MemoryRouter>
        <CentreNotifications donnees={{ ...vide, relances: [relance, relance] }} />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: /2 à traiter/ }))
    expect(screen.getByText('Messages à relancer')).toBeTruthy()
    expect(screen.getAllByText("Ana Test n'a pas répondu")).toHaveLength(2)
    expect(screen.getByRole('link', { name: /Tout voir/ }).getAttribute('href')).toBe('/messages')
  })
})

describe('VisiteGuidee', () => {
  it('ne se propose qu’une fois', () => {
    expect(visiteAFaire()).toBe(true)
    const fermer = vi.fn()
    render(<VisiteGuidee onFermer={fermer} />)
    fireEvent.click(screen.getByRole('button', { name: 'Passer' }))
    expect(fermer).toHaveBeenCalled()
    expect(visiteAFaire()).toBe(false)
  })

  it('parcourt les étapes jusqu’à « Commencer »', () => {
    render(<VisiteGuidee onFermer={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Bienvenue dans Vyra' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }))
    expect(screen.getByRole('heading', { name: /Le planning/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Précédent' }))
    expect(screen.getByRole('heading', { name: 'Bienvenue dans Vyra' })).toBeTruthy()
  })
})
