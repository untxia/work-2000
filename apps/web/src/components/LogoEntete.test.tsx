import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Marque } from './Marque'

describe('logo de l\u2019en-tête', () => {
  afterEach(cleanup)

  it('affiche le logo (en volume quand WebGL existe, plat sinon) à côté du nom', async () => {
    render(<Marque grande />)
    // jsdom n'a pas de WebGL : le logo plat prend le relais, avec son nom accessible
    expect((await screen.findAllByRole('img', { name: 'Vyra' })).length).toBeGreaterThan(0)
  })

  it('n\u2019affiche pas de logo quand la page en montre déjà un', () => {
    const { container } = render(<Marque grande sansLogo />)
    expect(container.querySelector('.logo-3d, .logo-vyra')).toBeNull()
  })
})
