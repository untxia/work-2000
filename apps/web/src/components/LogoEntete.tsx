import { lazy, Suspense } from 'react'
import { LogoVyra } from './LogoVyra'

// Three.js se charge après l'affichage de la page : le logo plat tient la place en attendant.
const Logo3D = lazy(() => import('./Logo3D').then((m) => ({ default: m.Logo3D })))

/**
 * Logo de l'en-tête : le logo **en volume**, qui tourne à 360° sur lui-même en continu.
 * Sans WebGL, ou si les animations sont réduites, il retombe sur le logo plat ou une pose fixe.
 */
export function LogoEntete({ taille = 64 }: { taille?: number }) {
  return (
    <Suspense fallback={<LogoVyra taille={taille} />}>
      <Logo3D hauteur={taille} largeur={taille} rotation="tour" vr={false} />
    </Suspense>
  )
}
