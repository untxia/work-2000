import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DELAI_ANNULATION_MS, FournisseurNotifications, useNotifications } from './Notifications'

function Bouton({ action }: { action: () => void }) {
  const { avecAnnulation, informer } = useNotifications()
  return (
    <>
      <button type="button" onClick={() => avecAnnulation('Validation de Marc', action)}>
        valider
      </button>
      <button type="button" onClick={() => informer('Enregistré')}>
        informer
      </button>
    </>
  )
}

describe('Notifications', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('exécute l’action à la fin du délai', () => {
    const action = vi.fn()
    render(
      <FournisseurNotifications>
        <Bouton action={action} />
      </FournisseurNotifications>,
    )
    fireEvent.click(screen.getByText('valider'))
    expect(screen.getByText('Validation de Marc')).toBeTruthy()
    expect(action).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(DELAI_ANNULATION_MS))
    expect(action).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Validation de Marc')).toBeNull()
  })

  it('n’exécute rien si l’utilisateur annule', () => {
    const action = vi.fn()
    render(
      <FournisseurNotifications>
        <Bouton action={action} />
      </FournisseurNotifications>,
    )
    fireEvent.click(screen.getByText('valider'))
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    act(() => void vi.advanceTimersByTime(DELAI_ANNULATION_MS * 2))
    expect(action).not.toHaveBeenCalled()
  })

  it('affiche un message d’information qui disparaît seul', () => {
    render(
      <FournisseurNotifications>
        <Bouton action={vi.fn()} />
      </FournisseurNotifications>,
    )
    fireEvent.click(screen.getByText('informer'))
    expect(screen.getByText('Enregistré')).toBeTruthy()
    act(() => void vi.advanceTimersByTime(5000))
    expect(screen.queryByText('Enregistré')).toBeNull()
  })

  it('exécute tout de suite sans fournisseur (pages isolées)', () => {
    const action = vi.fn()
    render(<Bouton action={action} />)
    fireEvent.click(screen.getByText('valider'))
    expect(action).toHaveBeenCalledTimes(1)
  })
})
