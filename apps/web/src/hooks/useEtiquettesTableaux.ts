import { useEffect } from 'react'

/**
 * Recopie l'intitulé de chaque colonne (`th`) sur les cellules (`td`) de sa colonne, dans l'attribut
 * `data-label`. Sur téléphone, la feuille de style affiche alors chaque ligne comme une carte
 * « intitulé : valeur » (voir `@media (max-width: 767px)` dans `styles/app.css`).
 *
 * Limites : une cellule fusionnée (`colSpan`) ou une colonne dont l'en-tête est masquée (`sr-only`,
 * colonne d'actions) n'a pas d'intitulé et s'affiche sans.
 */
export function etiqueterTableaux(racine: ParentNode): void {
  for (const table of racine.querySelectorAll('table')) {
    const intitules = [...table.querySelectorAll('thead th')].map((th) =>
      th.querySelector('.sr-only') ? '' : (th.textContent ?? '').trim(),
    )
    for (const ligne of table.querySelectorAll('tbody tr')) {
      ;[...ligne.children].forEach((cellule, i) => {
        const intitule = intitules[i]
        if (cellule instanceof HTMLElement && intitule && cellule.dataset.label !== intitule) {
          cellule.dataset.label = intitule
        }
      })
    }
  }
}

/** Étiquette les tableaux de `racine` maintenant puis à chaque modification de son contenu. */
export function useEtiquettesTableaux(racine: () => HTMLElement | null): void {
  useEffect(() => {
    const element = racine()
    if (!element) return
    etiqueterTableaux(element)
    const observateur = new MutationObserver(() => etiqueterTableaux(element))
    observateur.observe(element, { childList: true, subtree: true })
    return () => observateur.disconnect()
    // `racine` est recréé à chaque rendu : l'élément observé ne change pas pendant la vie du cadre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
