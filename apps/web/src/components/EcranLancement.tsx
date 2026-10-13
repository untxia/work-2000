import { useEffect, useState } from 'react'
import { mouvementReduit } from '../session/accessibilite'
import { LogoVyra } from './LogoVyra'
import { NomVyra } from './NomVyra'

/** Clé de session : l'animation n'est jouée qu'une fois par ouverture du navigateur (pas à chaque page). */
export const CLE_LANCEMENT = 'vyra.lancement'
const DUREE_MS = 2600
const FONDU_MS = 500

function dejaJoue(): boolean {
  try {
    return sessionStorage.getItem(CLE_LANCEMENT) === '1'
  } catch {
    return false
  }
}

/** Oublie que l'animation a été jouée : elle repart au prochain chargement (réglage « Revoir l'animation »). */
export function rejouerLancement(): void {
  try {
    sessionStorage.removeItem(CLE_LANCEMENT)
  } catch {
    // stockage indisponible : l'animation se rejouera de toute façon à chaque chargement
  }
}

/**
 * Écran de lancement : le logo se construit en perspective, les lettres du nom se tracent, puis l'écran se
 * fond dans l'application. Un clic ou une touche le passe. Absent si les animations sont réduites.
 */
export function EcranLancement() {
  const [phase, setPhase] = useState<'actif' | 'sortie' | 'fini'>(() =>
    dejaJoue() || mouvementReduit() ? 'fini' : 'actif',
  )

  useEffect(() => {
    if (phase !== 'actif') return
    try {
      sessionStorage.setItem(CLE_LANCEMENT, '1')
    } catch {
      // sans stockage, l'animation pourra se rejouer : sans gravité
    }
    const sortir = () => setPhase('sortie')
    const minuteur = setTimeout(sortir, DUREE_MS)
    window.addEventListener('keydown', sortir)
    return () => {
      clearTimeout(minuteur)
      window.removeEventListener('keydown', sortir)
    }
  }, [phase])

  useEffect(() => {
    if (phase !== 'sortie') return
    const minuteur = setTimeout(() => setPhase('fini'), FONDU_MS)
    return () => clearTimeout(minuteur)
  }, [phase])

  if (phase === 'fini') return null
  return (
    <div
      className={phase === 'sortie' ? 'lancement sortie' : 'lancement'}
      role="presentation"
      onClick={() => setPhase('sortie')}
    >
      <div className="lancement-scene">
        <LogoVyra taille={150} titre="Vyra" anime />
        <NomVyra hauteur={34} anime />
      </div>
    </div>
  )
}
