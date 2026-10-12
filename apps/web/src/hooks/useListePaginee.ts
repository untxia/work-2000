import { useCallback, useEffect, useState } from 'react'

/** Nombre d'éléments demandés à chaque page. */
export const TAILLE_PAGE = 20

interface Etat<T> {
  /** Identifie la demande (dépendances + numéro de rechargement) à laquelle ces éléments répondent. */
  signature: string
  elements: T[]
  /** Vrai quand la dernière page reçue n'était pas pleine : il n'y a rien de plus à charger. */
  complet: boolean
  error?: Error
}

/**
 * Charge une liste par pages de `TAILLE_PAGE` : la première à l'ouverture ou quand `deps` change, les
 * suivantes sur `chargerPlus()`.
 *
 * - `loading` : la première page n'est pas encore arrivée pour les dépendances courantes ;
 * - les éléments précédents restent affichés pendant un rechargement ;
 * - une réponse arrivée après un changement de dépendances est ignorée.
 *
 * `deps` doit être sérialisable en JSON (ex. le texte de la recherche).
 */
export function useListePaginee<T>(charger: (skip: number, limit: number) => Promise<T[]>, deps: readonly unknown[]) {
  const [version, setVersion] = useState(0)
  const [etat, setEtat] = useState<Etat<T>>()
  const [chargementSuite, setChargementSuite] = useState(false)
  const signature = JSON.stringify([...deps, version])

  useEffect(() => {
    let annule = false
    charger(0, TAILLE_PAGE).then(
      (elements) => !annule && setEtat({ signature, elements, complet: elements.length < TAILLE_PAGE }),
      (error: Error) => !annule && setEtat({ signature, elements: [], complet: true, error }),
    )
    return () => {
      annule = true
    }
    // `charger` est recréé à chaque rendu : seule la signature des dépendances relance le chargement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  const aJour = etat?.signature === signature

  const chargerPlus = useCallback(async () => {
    if (!etat || !aJour || etat.complet || chargementSuite) return
    setChargementSuite(true)
    try {
      const suite = await charger(etat.elements.length, TAILLE_PAGE)
      setEtat((courant) =>
        courant?.signature === etat.signature
          ? { ...courant, elements: [...courant.elements, ...suite], complet: suite.length < TAILLE_PAGE, error: undefined }
          : courant,
      )
    } catch (error) {
      setEtat((courant) => (courant?.signature === etat.signature ? { ...courant, error: error as Error } : courant))
    } finally {
      setChargementSuite(false)
    }
  }, [etat, aJour, chargementSuite, charger])

  return {
    elements: etat?.elements,
    error: etat?.error,
    loading: !aJour,
    chargementSuite,
    aPlus: aJour && !etat.complet,
    chargerPlus,
    reload: useCallback(() => setVersion((v) => v + 1), []),
  }
}
