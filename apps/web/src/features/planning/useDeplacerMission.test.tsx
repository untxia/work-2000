import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDeplacerMission } from './useDeplacerMission'

const { obtenirMission, modifierMission } = vi.hoisted(() => ({ obtenirMission: vi.fn(), modifierMission: vi.fn() }))
vi.mock('../../api/missions', () => ({ obtenirMission, modifierMission }))

describe('useDeplacerMission', () => {
  beforeEach(() => {
    obtenirMission.mockReset().mockResolvedValue({ date_debut: '2026-10-30T08:00:00', date_fin: '2026-10-31T17:00:00' })
    modifierMission.mockReset().mockResolvedValue({})
  })

  it('décale le début et la fin de la mission, puis recharge', async () => {
    const apres = vi.fn()
    const { result } = renderHook(() => useDeplacerMission(apres))
    result.current(12, 3, 'Serveur chez Café')
    await vi.waitFor(() => expect(apres).toHaveBeenCalled())
    expect(modifierMission).toHaveBeenCalledWith(12, { date_debut: '2026-11-02T08:00:00', date_fin: '2026-11-03T17:00:00' })
  })

  it('ne fait rien quand la mission reste le même jour', () => {
    const { result } = renderHook(() => useDeplacerMission(vi.fn()))
    result.current(12, 0, 'Serveur')
    expect(obtenirMission).not.toHaveBeenCalled()
  })
})
