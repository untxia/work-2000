import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Horloge } from './Horloge'

describe('Horloge', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 9, 13, 14, 32, 5))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('affiche l\'heure et avance chaque seconde', async () => {
    const { container } = render(<Horloge />)
    expect(container.textContent).toBe('14:32:05')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(container.textContent).toBe('14:32:08')
  })

  it('s\'arrête au démontage', async () => {
    const { unmount } = render(<Horloge />)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
