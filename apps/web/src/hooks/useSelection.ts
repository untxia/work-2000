import { useCallback, useState } from 'react'

/** Lignes cochées d'une liste, par identifiant. */
export function useSelection() {
  const [ids, setIds] = useState<ReadonlySet<number>>(new Set())

  const basculer = useCallback((id: number) => {
    setIds((courant) => {
      const suivant = new Set(courant)
      if (!suivant.delete(id)) suivant.add(id)
      return suivant
    })
  }, [])

  /** Coche tout ce qui est affiché, ou décoche tout si tout était déjà coché. */
  const basculerTout = useCallback((affiches: number[]) => {
    setIds((courant) => (affiches.every((id) => courant.has(id)) ? new Set() : new Set(affiches)))
  }, [])

  const vider = useCallback(() => setIds(new Set()), [])

  return { ids, basculer, basculerTout, vider }
}
