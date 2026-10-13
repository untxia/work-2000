import { useEffect, useRef, useState } from 'react'
import {
  AmbientLight,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  Shape,
  SphereGeometry,
  TorusGeometry,
  WebGLRenderer,
} from 'three'
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js'
import { mouvementReduit } from '../session/accessibilite'
import { LogoVyra } from './LogoVyra'

/**
 * Pièces de la marque (même dessin que LogoVyra et public/vyra-mark.svg), sur la grille de 64 :
 * [points, couleur, décalage en profondeur]. Le décalage « éclate » légèrement le logo en volume.
 */
const PIECES: { points: [number, number][]; couleur: number; z: number }[] = [
  { points: [[2, 6], [15.5, 6], [35, 53], [32, 58], [28, 58]], couleur: 0x6f66ff, z: 0 },
  { points: [[27.5, 53.84], [40.5, 53.84], [48, 38.24], [35, 38.24]], couleur: 0x3fb4ff, z: 2.5 },
  { points: [[37, 34.08], [50, 34.08], [56.5, 20.56], [43.5, 20.56]], couleur: 0x2cc8ff, z: 5 },
  { points: [[45.5, 16.4], [58.5, 16.4], [62, 9.12], [49, 9.12]], couleur: 0x19e0ff, z: 7.5 },
]
const ECHELLE = 0.05 // 64 unités de grille ≈ 3,2 unités de scène
const CENTRE = 32

function webglDisponible(): boolean {
  try {
    const toile = document.createElement('canvas')
    return Boolean(toile.getContext('webgl2') ?? toile.getContext('webgl'))
  } catch {
    return false
  }
}

/**
 * Logo de Vyra en volume : il tourne doucement, flotte et suit le pointeur ; l'étincelle tourne autour du V.
 * Sur un casque compatible WebXR, un bouton « Entrer en VR » pose le logo devant soi.
 * Sans WebGL, ou si l'utilisateur demande moins d'animations, on retombe sur le logo plat ou une pose fixe.
 */
interface Props {
  hauteur?: number
  /** Largeur fixe en pixels ; absente, le logo prend la largeur de son conteneur. */
  largeur?: number
  /** `tour` : rotation continue à 360° sur lui-même (en-tête) ; sinon il oscille et suit le pointeur. */
  rotation?: 'oscillation' | 'tour'
  /** Bouton « Entrer en VR » quand un casque est détecté (désactivé dans l'en-tête). */
  vr?: boolean
}

/** Un tour complet en 7 secondes. */
const SECONDES_PAR_TOUR = 7

export function Logo3D({ hauteur = 220, largeur: largeurFixe, rotation = 'oscillation', vr = true }: Props) {
  const zone = useRef<HTMLDivElement>(null)
  const [sansWebGL] = useState(() => !webglDisponible())

  useEffect(() => {
    const conteneur = zone.current
    if (!conteneur || sansWebGL) return

    let rendu: WebGLRenderer
    try {
      rendu = new WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      return // contexte refusé malgré le test : le conteneur reste vide plutôt que de planter
    }
    const reduit = mouvementReduit()

    const scene = new Scene()
    const camera = new PerspectiveCamera(35, 1, 0.1, 50)
    // plus près quand le logo occupe un petit carré (en-tête) : il remplit sa case
    camera.position.set(0, 0, largeurFixe ? 5.3 : 7.2)

    rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    rendu.domElement.className = 'toile-logo'
    conteneur.appendChild(rendu.domElement)

    scene.add(new AmbientLight(0xffffff, 0.9))
    const lumiere = new DirectionalLight(0xffffff, 2)
    lumiere.position.set(-3, 4, 6)
    scene.add(lumiere)
    const contreJour = new DirectionalLight(0xffffff, 1.4)
    contreJour.position.set(3, 2, -6)
    scene.add(contreJour)
    const lueur = new PointLight(0x19e0ff, 25, 12)
    lueur.position.set(3, -2, 3)
    scene.add(lueur)

    const logo = new Group() // pivote, flotte et se met à l'échelle en VR
    const pieces = new Group()
    logo.add(pieces)
    scene.add(logo)

    const geometries: ExtrudeGeometry[] = []
    const materiaux: MeshStandardMaterial[] = []
    for (const piece of PIECES) {
      const forme = new Shape()
      piece.points.forEach(([x, y], i) => {
        const px = (x - CENTRE) * ECHELLE
        const py = (CENTRE - y) * ECHELLE // l'axe y du dessin va vers le bas
        if (i === 0) forme.moveTo(px, py)
        else forme.lineTo(px, py)
      })
      const geometrie = new ExtrudeGeometry(forme, {
        depth: 0.16,
        bevelEnabled: true,
        bevelSize: 0.02,
        bevelThickness: 0.03,
        bevelSegments: 2,
      })
      const materiau = new MeshStandardMaterial({
        color: piece.couleur,
        emissive: piece.couleur,
        emissiveIntensity: 0.25,
        metalness: 0.35,
        roughness: 0.3,
      })
      const mesh = new Mesh(geometrie, materiau)
      mesh.position.z = piece.z * ECHELLE
      pieces.add(mesh)
      geometries.push(geometrie)
      materiaux.push(materiau)
    }

    // Étincelle : un point lumineux dans l'ouverture du V, et son anneau en orbite
    const etincelle = new Group()
    etincelle.position.set((30 - CENTRE) * ECHELLE, (CENTRE - 16) * ECHELLE, 0.1)
    const coeur = new SphereGeometry(0.16, 24, 24)
    const matCoeur = new MeshStandardMaterial({ color: 0x19e0ff, emissive: 0x19e0ff, emissiveIntensity: 1.2 })
    etincelle.add(new Mesh(coeur, matCoeur))
    const anneau = new TorusGeometry(0.35, 0.018, 12, 64)
    const matAnneau = new MeshStandardMaterial({ color: 0x19e0ff, emissive: 0x19e0ff, emissiveIntensity: 0.8 })
    const orbite = new Mesh(anneau, matAnneau)
    orbite.rotation.x = Math.PI / 2.4
    etincelle.add(orbite)
    pieces.add(etincelle)

    // Taille et pointeur
    function dimensionner() {
      const largeur = largeurFixe ?? (conteneur!.clientWidth || 320)
      rendu.setSize(largeur, hauteur)
      camera.aspect = largeur / hauteur
      camera.updateProjectionMatrix()
    }
    dimensionner()
    const observateur = new ResizeObserver(dimensionner)
    observateur.observe(conteneur)

    const pointeur = { x: 0, y: 0 }
    const surPointeur = (e: PointerEvent) => {
      pointeur.x = (e.clientX / window.innerWidth) * 2 - 1
      pointeur.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    const tour = rotation === 'tour'
    if (!reduit && !tour) window.addEventListener('pointermove', surPointeur)

    // Réalité virtuelle : le logo se pose à 1,5 m devant, à hauteur d'yeux
    rendu.xr.enabled = vr
    const surDebutVR = () => {
      logo.position.set(0, 1.4, -1.5)
      logo.scale.setScalar(0.45)
    }
    const surFinVR = () => {
      logo.position.set(0, 0, 0)
      logo.scale.setScalar(1)
    }
    rendu.xr.addEventListener('sessionstart', surDebutVR)
    rendu.xr.addEventListener('sessionend', surFinVR)

    let boutonVR: HTMLElement | null = null
    const xr = (navigator as Navigator & { xr?: { isSessionSupported(mode: string): Promise<boolean> } }).xr
    let actif = true
    if (vr) xr?.isSessionSupported('immersive-vr').then(
      (ok) => {
        if (!ok || !actif) return
        boutonVR = VRButton.createButton(rendu)
        boutonVR.className = 'bouton-vr'
        boutonVR.removeAttribute('style')
        conteneur.appendChild(boutonVR)
      },
      () => {},
    )

    // Pose fixe, légèrement tournée, si les animations sont réduites
    logo.rotation.y = -0.45
    const debut = performance.now()
    rendu.setAnimationLoop((maintenant) => {
      if (!reduit) {
        const t = (maintenant - debut) / 1000
        if (tour) {
          // rotation continue, à vitesse constante, sur lui-même
          logo.rotation.y = (t / SECONDES_PAR_TOUR) * Math.PI * 2
          logo.rotation.x = 0.12
        } else {
          const cible = Math.sin(t * 0.55) * 0.6 + pointeur.x * 0.5
          logo.rotation.y += (cible - logo.rotation.y) * 0.06
          logo.rotation.x += (pointeur.y * 0.25 - logo.rotation.x) * 0.06
        }
        if (!rendu.xr.isPresenting) logo.position.y = Math.sin(t * 1.1) * 0.08
        orbite.rotation.z = t * 1.8
        pieces.children.forEach((enfant, i) => {
          if (enfant instanceof Mesh) enfant.position.z = (PIECES[i].z + Math.sin(t * 0.9 + i) * 0.8) * ECHELLE
        })
      }
      rendu.render(scene, camera)
    })

    return () => {
      actif = false
      rendu.setAnimationLoop(null)
      observateur.disconnect()
      window.removeEventListener('pointermove', surPointeur)
      rendu.xr.removeEventListener('sessionstart', surDebutVR)
      rendu.xr.removeEventListener('sessionend', surFinVR)
      boutonVR?.remove()
      geometries.forEach((g) => g.dispose())
      materiaux.forEach((m) => m.dispose())
      coeur.dispose()
      anneau.dispose()
      matCoeur.dispose()
      matAnneau.dispose()
      rendu.dispose()
      rendu.domElement.remove()
    }
  }, [hauteur, largeurFixe, rotation, vr, sansWebGL])

  if (sansWebGL) {
    return (
      <div className={largeurFixe ? 'logo-3d logo-plat compact' : 'logo-3d logo-plat'} style={{ height: hauteur, width: largeurFixe }}>
        <LogoVyra taille={largeurFixe ? Math.min(hauteur, largeurFixe) : Math.round(hauteur * 0.6)} titre="Vyra" />
      </div>
    )
  }
  return (
    <div
      ref={zone}
      className={largeurFixe ? 'logo-3d compact' : 'logo-3d'}
      style={{ height: hauteur, width: largeurFixe }}
      role="img"
      aria-label="Logo Vyra en trois dimensions, animé"
    />
  )
}
