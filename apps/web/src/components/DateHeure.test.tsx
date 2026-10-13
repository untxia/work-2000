import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DateHeure, momentDeLaJournee, salutation } from './DateHeure'

describe('DateHeure', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 9, 13, 14, 32, 5)) // mardi 13 octobre 2026, 14 h 32 min 5 s
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('affiche la tuile de date, l\u2019heure, la semaine et le moment de la journée', () => {
    const { container } = render(<DateHeure />)
    expect(container.querySelector('.tuile-jour')?.textContent).toBe('13')
    expect(container.querySelector('.tuile-mois')?.textContent).toMatch(/oct/)
    expect(container.querySelector('.heure')?.textContent).toBe('14:3205')
    expect(container.querySelector('.sous-heure')?.textContent).toBe('Après-midi · Semaine 42')
  })

  it('salue par le prénom, avec la salutation du moment', () => {
    const { container } = render(<DateHeure prenom="Chris" />)
    expect(container.querySelector('.salut')?.textContent).toBe('Bon après-midi Chris')
  })

  it('donne la date complète aux lecteurs d\u2019écran', () => {
    render(<DateHeure />)
    expect(screen.getByText('Mardi 13 octobre 2026, semaine 42')).toBeTruthy()
  })

  it('avance chaque seconde et s\u2019arrête au démontage', async () => {
    const { container, unmount } = render(<DateHeure />)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(container.querySelector('.secondes')?.textContent).toBe('08')
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('momentDeLaJournee', () => {
  it('découpe la journée', () => {
    const h = (heure: number) => momentDeLaJournee(new Date(2026, 9, 13, heure))
    expect(h(8)).toEqual({ icone: 'soleil', libelle: 'Matin' })
    expect(h(14).libelle).toBe('Après-midi')
    expect(h(19)).toEqual({ icone: 'lune', libelle: 'Soirée' })
    expect(h(2)).toEqual({ icone: 'lune', libelle: 'Nuit' })
  })
})

describe('salutation', () => {
  it('change au fil de la journée', () => {
    const s = (heure: number) => salutation(new Date(2026, 9, 13, heure))
    expect([s(8), s(14), s(19), s(23), s(3)]).toEqual(['Bonjour', 'Bon après-midi', 'Bonsoir', 'Bonne nuit', 'Bonne nuit'])
  })
})
