import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Session } from './Session'

const connecteEn = (role: string) =>
  vi.mocked(fetch).mockImplementation(() =>
    Promise.resolve(new Response(JSON.stringify({ email: 'x@exemple.fr', nom: 'X', role, via: 'jeton' }), { status: 200 })),
  )

function afficher(role: string, espace: boolean) {
  connecteEn(role)
  return render(
    <MemoryRouter initialEntries={[espace ? '/mon-espace' : '/']}>
      <Routes>
        <Route path="/mon-espace" element={<Session espace><p>côté personnel</p></Session>} />
        <Route path="/" element={<Session><p>côté agence</p></Session>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Session : chacun reste de son côté', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('un intérimaire qui ouvre l\'application de l\'agence est renvoyé vers son espace', async () => {
    afficher('interimaire', false)
    expect(await screen.findByText('côté personnel')).toBeTruthy()
  })

  it('un membre de l\'agence qui ouvre l\'espace personnel est renvoyé vers l\'application', async () => {
    afficher('recruteur', true)
    expect(await screen.findByText('côté agence')).toBeTruthy()
  })

  it('un candidat reste dans son espace', async () => {
    afficher('candidat', true)
    expect(await screen.findByText('côté personnel')).toBeTruthy()
  })
})
