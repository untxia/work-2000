import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BandeauModeTest } from './BandeauModeTest'

describe('BandeauModeTest', () => {
  afterEach(cleanup)

  it('prévient quand on est entré sans connexion', () => {
    render(<BandeauModeTest via="acces_ouvert" />)
    expect(screen.getByRole('status').textContent).toContain('Mode test')
  })

  it('ne dit rien à une personne connectée', () => {
    const { container } = render(<BandeauModeTest via="jeton" />)
    expect(container.textContent).toBe('')
  })
})
