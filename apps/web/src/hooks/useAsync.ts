import { useCallback, useEffect, useState } from 'react'

interface Resultat<T> {
  /** Identifie la demande à laquelle ce résultat répond (dépendances + numéro de rechargement). */
  signature: string
  data?: T
  error?: Error
}

/**
 * Charge une donnée asynchrone et la recharge quand `deps` change ou sur `reload()`.
 *
 * - `loading` est vrai tant que le résultat affiché ne correspond pas aux dépendances courantes ;
 * - la donnée précédente reste affichée pendant un rechargement ;
 * - une réponse arrivée après un changement de dépendances est ignorée.
 *
 * `deps` doit être sérialisable en JSON (nombres, textes, listes d'objets simples).
 */
export function useAsync<T>(charger: () => Promise<T>, deps: readonly unknown[]) {
  const [version, setVersion] = useState(0)
  const [resultat, setResultat] = useState<Resultat<T>>()
  const signature = JSON.stringify([...deps, version])

  useEffect(() => {
    let annule = false
    charger().then(
      (data) => !annule && setResultat({ signature, data }),
      (error: Error) => !annule && setResultat({ signature, error }),
    )
    return () => {
      annule = true
    }
    // `charger` est recréé à chaque rendu : seule la signature des dépendances relance le chargement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  const aJour = resultat?.signature === signature
  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return {
    data: resultat?.data,
    error: aJour ? resultat.error : undefined,
    loading: !aJour,
    reload,
  }
}
