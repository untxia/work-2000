import { lazy, Suspense } from 'react'
import { LogoVyra } from '../../components/LogoVyra'
import { rejouerLancement } from '../../components/EcranLancement'

// Three.js ne se charge que sur cette page.
const Logo3D = lazy(() => import('../../components/Logo3D').then((m) => ({ default: m.Logo3D })))

/** Le logo en 3D, avec l'entrée en réalité virtuelle (WebXR) quand l'appareil la propose. */
export function ExperiencePage() {
  const securise = window.isSecureContext
  return (
    <>
      <div className="entete">
        <h1>Vyra en 3D et en réalité virtuelle</h1>
      </div>
      <p className="muted">
        Le logo est un objet en volume : faites-le tourner avec la souris ou le doigt. Avec un casque compatible, un
        bouton « Entrer en VR » le pose devant vous.
      </p>

      <section className="card" aria-labelledby="titre-scene">
        <h2 id="titre-scene">Logo en volume</h2>
        <Suspense
          fallback={
            <div className="logo-3d logo-plat" style={{ height: 420 }}>
              <LogoVyra taille={200} titre="Vyra" />
            </div>
          }
        >
          <Logo3D hauteur={420} />
        </Suspense>
        {!securise && (
          <div className="alerte" role="alert">
            <span aria-hidden="true">⚠</span>
            La réalité virtuelle demande une connexion sécurisée (HTTPS). Sur cette adresse, le bouton « Entrer en VR »
            n'apparaîtra pas, même avec un casque.
          </div>
        )}
        <p className="small muted">
          Casques compatibles : navigateurs WebXR (par exemple celui des casques Meta Quest). Le rendu en casque n'a
          pas pu être testé par l'équipe faute de matériel : dites-nous ce que vous voyez.
        </p>
      </section>

      <section className="card" aria-labelledby="titre-lancement">
        <h2 id="titre-lancement">Animation de lancement</h2>
        <p>
          À l'ouverture de Vyra, le logo se construit et le nom se trace (une fois par session, désactivée si vous
          avez demandé moins d'animations).
        </p>
        <button
          type="button"
          className="btn secondaire"
          onClick={() => {
            rejouerLancement()
            window.location.reload()
          }}
        >
          Revoir l'animation de lancement
        </button>
      </section>
    </>
  )
}
