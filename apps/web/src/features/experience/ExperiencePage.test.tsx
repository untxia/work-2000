import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExperiencePage } from './ExperiencePage'

describe('ExperiencePage', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('présente le logo en volume et l\'animation de lancement', async () => {
    render(<ExperiencePage />)
    expect(screen.getByRole('heading', { name: /3D et en réalité virtuelle/ })).toBeTruthy()
    expect(await screen.findAllByRole('img', { name: /Vyra|Logo Vyra/ })).not.toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Revoir l\'animation de lancement' })).toBeTruthy()
  })

  it('prévient que la réalité virtuelle demande HTTPS quand la connexion n\'est pas sécurisée', () => {
    vi.stubGlobal('isSecureContext', false)
    render(<ExperiencePage />)
    expect(screen.getByRole('alert').textContent).toMatch(/HTTPS/)
  })

  it('ne prévient pas sur une connexion sécurisée', () => {
    vi.stubGlobal('isSecureContext', true)
    render(<ExperiencePage />)
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
