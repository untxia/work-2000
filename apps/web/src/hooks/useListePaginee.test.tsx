import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TAILLE_PAGE, useListePaginee } from './useListePaginee'

/** Fournit `total` éléments numérotés, par pages, comme le ferait l'API. */
const source = (total: number) =>
  vi.fn(async (skip: number, limit: number) =>
    Array.from({ length: Math.max(0, Math.min(limit, total - skip)) }, (_, i) => skip + i + 1),
  )

function Sonde({ charger, recherche }: { charger: (s: number, l: number) => Promise<number[]>; recherche: string }) {
  const { elements, aPlus, chargerPlus, loading } = useListePaginee(charger, [recherche])
  return (
    <div>
      <span data-testid="etat">{loading ? 'chargement' : 'pret'}</span>
      <span data-testid="nombre">{elements?.length ?? 0}</span>
      <span data-testid="plus">{String(aPlus)}</span>
      <button onClick={() => void chargerPlus()}>plus</button>
    </div>
  )
}

const texte = (id: string) => screen.getByTestId(id).textContent

describe('useListePaginee', () => {
  afterEach(cleanup)

  it('charge la première page puis les suivantes jusqu\'à la fin', async () => {
    const charger = source(TAILLE_PAGE + 5)
    render(<Sonde charger={charger} recherche="" />)

    await vi.waitFor(() => expect(texte('nombre')).toBe(String(TAILLE_PAGE)))
    expect(texte('plus')).toBe('true')
    expect(charger).toHaveBeenCalledWith(0, TAILLE_PAGE)

    await act(async () => screen.getByText('plus').click())
    await vi.waitFor(() => expect(texte('nombre')).toBe(String(TAILLE_PAGE + 5)))
    expect(texte('plus')).toBe('false')
    expect(charger).toHaveBeenLastCalledWith(TAILLE_PAGE, TAILLE_PAGE)
  })

  it('ne propose rien de plus quand tout tient sur une page', async () => {
    render(<Sonde charger={source(3)} recherche="" />)
    await vi.waitFor(() => expect(texte('nombre')).toBe('3'))
    expect(texte('plus')).toBe('false')
  })

  it('repart de la première page quand la recherche change', async () => {
    const charger = source(TAILLE_PAGE * 2)
    const { rerender } = render(<Sonde charger={charger} recherche="" />)
    await vi.waitFor(() => expect(texte('nombre')).toBe(String(TAILLE_PAGE)))
    await act(async () => screen.getByText('plus').click())
    await vi.waitFor(() => expect(texte('nombre')).toBe(String(TAILLE_PAGE * 2)))

    rerender(<Sonde charger={charger} recherche="dup" />)
    await vi.waitFor(() => expect(texte('nombre')).toBe(String(TAILLE_PAGE)))
    expect(charger).toHaveBeenLastCalledWith(0, TAILLE_PAGE)
  })
})
