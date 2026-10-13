import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'

describe('ConfirmDialog', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '')
    }
  })
  afterEach(cleanup)

  it('confirme directement sans double validation', () => {
    const onConfirmer = vi.fn()
    render(
      <ConfirmDialog titre="Supprimer" message="Sûr ?" libelleConfirmer="Supprimer" onConfirmer={onConfirmer} onAnnuler={() => {}} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))
    expect(onConfirmer).toHaveBeenCalledOnce()
  })

  it('exige de cocher la confirmation avant de supprimer', () => {
    const onConfirmer = vi.fn()
    render(
      <ConfirmDialog
        titre="Supprimer"
        message="Sûr ?"
        confirmation="Je confirme la suppression définitive de Marc Lacaze"
        libelleConfirmer="Supprimer définitivement"
        onConfirmer={onConfirmer}
        onAnnuler={() => {}}
      />,
    )
    const bouton = screen.getByRole('button', { name: 'Supprimer définitivement' })
    expect(bouton).toHaveProperty('disabled', true)
    fireEvent.click(bouton)
    expect(onConfirmer).not.toHaveBeenCalled()

    fireEvent.click(screen.getByLabelText('Je confirme la suppression définitive de Marc Lacaze'))
    expect(bouton).toHaveProperty('disabled', false)
    fireEvent.click(bouton)
    expect(onConfirmer).toHaveBeenCalledOnce()
  })
})
