import { useState } from 'react'

const CLE = 'work2000.menu.reduit'

function lire(): boolean {
  try {
    return localStorage.getItem(CLE) === '1'
  } catch {
    return false
  }
}

/**
 * Menu de gauche rangé (icônes seules) ou déployé (icônes et noms). Le choix est retenu dans ce navigateur ;
 * par défaut le menu est déployé.
 */
export function useMenuReduit(): [boolean, () => void] {
  const [reduit, setReduit] = useState(lire)

  function basculer() {
    const suivant = !reduit
    setReduit(suivant)
    try {
      localStorage.setItem(CLE, suivant ? '1' : '0')
    } catch {
      // le choix vaut pour cette session seulement
    }
  }

  return [reduit, basculer]
}
