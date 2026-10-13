import { useEffect, useRef } from 'react'
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  BufferGeometry,
  Float32BufferAttribute,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import type { Calendrier } from '../../api/types'
import { disposerPlanning, type Bloc3D } from '../../lib/planning3d'

interface Props {
  calendrier: Calendrier
  lundi: Date
  onOuvrirMission: (idMission: number) => void
  /** Appelé quand le navigateur ne sait pas afficher de 3D : l'écran revient à la grille. */
  onIndisponible: () => void
}

const jourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })
const HAUTEUR_MAX_PX = 520
const DUREE_MONTEE_MS = 650

/** Rôle d'une couleur dans la scène : la variable de la charte qui la fournit, et une valeur de secours. */
const COULEURS = {
  valide: ['--w2k-success', '#2e9d5c'],
  propose: ['--w2k-warning', '#d99a1b'],
  indisponible: ['--w2k-text-muted', '#8a94a8'],
  annule: ['--w2k-border', '#c3cad6'],
  sol: ['--w2k-surface', '#ffffff'],
  trait: ['--w2k-border', '#c3cad6'],
} as const
type Role = keyof typeof COULEURS

function couleur(role: Role): Color {
  const [variable, secours] = COULEURS[role]
  const valeur = getComputedStyle(document.documentElement).getPropertyValue(variable).trim()
  try {
    return new Color(valeur || secours)
  } catch {
    return new Color(secours)
  }
}

function roleDuBloc(b: Bloc3D): Role {
  if (b.type === 'indisponibilite') return 'indisponible'
  return b.statut === 'valide' ? 'valide' : b.statut === 'propose' ? 'propose' : 'annule'
}

function etiquette(texte: string, classe: string): CSS2DObject {
  const el = document.createElement('div')
  el.className = `etiquette-3d ${classe}`
  el.textContent = texte
  return new CSS2DObject(el)
}

/**
 * Planning en volume : un bloc par créneau, une ligne par intérimaire, un jour par colonne.
 * Tourner (glisser), zoomer (molette ou pincement), cliquer un bloc pour ouvrir la mission.
 * La grille de la semaine reste la vue de référence (lecteurs d'écran, clavier) ; cette vue est un plus.
 */
export function Planning3D({ calendrier, lundi, onOuvrirMission, onIndisponible }: Props) {
  const conteneur = useRef<HTMLDivElement>(null)
  const info = useRef<HTMLDivElement>(null)
  // Les rappels changent à chaque rendu de la page : on les lit par référence pour ne pas refaire la scène.
  const rappels = useRef({ onOuvrirMission, onIndisponible })
  useEffect(() => {
    rappels.current = { onOuvrirMission, onIndisponible }
  })

  useEffect(() => {
    const zone = conteneur.current
    if (!zone) return

    let rendu: WebGLRenderer
    try {
      rendu = new WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      rappels.current.onIndisponible()
      return
    }

    const mouvementReduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const disposition = disposerPlanning(calendrier, lundi)
    const centre = new Vector3(disposition.largeur / 2, 0, disposition.profondeur / 2)

    const scene = new Scene()
    const camera = new PerspectiveCamera(38, 1, 0.1, 200)
    const distance = Math.max(disposition.largeur, disposition.profondeur, 8) * 1.25
    camera.position.set(centre.x - distance * 0.12, distance * 0.95, centre.z + distance * 0.85)

    rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    rendu.shadowMap.enabled = true
    rendu.shadowMap.type = PCFSoftShadowMap
    rendu.domElement.className = 'toile-3d'
    zone.appendChild(rendu.domElement)

    const etiquettes = new CSS2DRenderer()
    etiquettes.domElement.className = 'etiquettes-3d'
    zone.appendChild(etiquettes.domElement)

    const controles = new OrbitControls(camera, etiquettes.domElement)
    controles.target.copy(centre)
    controles.enableDamping = true
    controles.maxPolarAngle = Math.PI / 2 - 0.06
    controles.minDistance = 4
    controles.maxDistance = distance * 2.2
    controles.listenToKeyEvents(zone)

    scene.add(new AmbientLight(0xffffff, 0.85))
    const soleil = new DirectionalLight(0xffffff, 1.5)
    soleil.position.set(centre.x - 6, 14, centre.z + 9)
    soleil.castShadow = true
    soleil.shadow.mapSize.set(1024, 1024)
    const etendue = Math.max(disposition.largeur, disposition.profondeur) + 4
    Object.assign(soleil.shadow.camera, { left: -etendue, right: etendue, top: etendue, bottom: -etendue })
    soleil.target.position.copy(centre)
    scene.add(soleil, soleil.target)

    // Sol et traits de séparation des jours
    const materiaux = new Map<Role, MeshStandardMaterial | LineBasicMaterial>()
    const sol = new Mesh(
      new PlaneGeometry(disposition.largeur + 2, Math.max(disposition.profondeur, 3) + 2),
      new MeshStandardMaterial({ roughness: 0.9 }),
    )
    sol.rotation.x = -Math.PI / 2
    sol.position.set(centre.x, -0.001, centre.z)
    sol.receiveShadow = true
    scene.add(sol)
    materiaux.set('sol', sol.material as MeshStandardMaterial)

    const points: number[] = []
    for (let j = 0; j <= disposition.largeur; j++) {
      points.push(j, 0.002, -0.5, j, 0.002, disposition.profondeur + 0.5)
    }
    const traits = new BufferGeometry()
    traits.setAttribute('position', new Float32BufferAttribute(points, 3))
    const matTrait = new LineBasicMaterial()
    scene.add(new LineSegments(traits, matTrait))
    materiaux.set('trait', matTrait)

    // Libellés des jours et des personnes
    for (let j = 0; j < disposition.largeur; j++) {
      const jour = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + j)
      const e = etiquette(jourCourt.format(jour), 'jour')
      e.position.set(j + 0.5, 0, -0.9)
      scene.add(e)
    }
    for (const ligne of disposition.lignes) {
      const e = etiquette(ligne.nom, 'personne')
      e.position.set(-0.4, 0, ligne.z)
      scene.add(e)
    }

    // Blocs
    const groupe = new Group()
    scene.add(groupe)
    const blocs: Mesh[] = []
    disposition.blocs.forEach((b, index) => {
      const role = roleDuBloc(b)
      const materiau = new MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 })
      const mesh = new Mesh(new BoxGeometry(b.largeur - 0.06, b.hauteur, b.profondeur), materiau)
      mesh.position.set(b.x, b.hauteur / 2, b.z)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.userData = { bloc: b, role, index }
      mesh.scale.y = mouvementReduit ? 1 : 0.001
      groupe.add(mesh)
      blocs.push(mesh)
    })

    function colorier() {
      for (const [role, materiau] of materiaux) materiau.color = couleur(role)
      for (const mesh of blocs) (mesh.material as MeshStandardMaterial).color = couleur(mesh.userData.role as Role)
    }
    colorier()

    // Survol et clic
    const rayon = new Raycaster()
    const pointeur = new Vector2()
    let survole: Mesh | null = null
    let appui: { x: number; y: number } | null = null

    function viser(e: PointerEvent): Mesh | null {
      const r = zone!.getBoundingClientRect()
      pointeur.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      rayon.setFromCamera(pointeur, camera)
      const touche = rayon.intersectObjects(blocs, false)[0]
      return (touche?.object as Mesh | undefined) ?? null
    }
    function surligner(cible: Mesh | null, e?: PointerEvent) {
      if (survole && survole !== cible) (survole.material as MeshStandardMaterial).emissive.set(0x000000)
      survole = cible
      const bulle = info.current
      if (cible && e && bulle) {
        ;(cible.material as MeshStandardMaterial).emissive.set(0x333333)
        const b = cible.userData.bloc as Bloc3D
        const r = zone!.getBoundingClientRect()
        bulle.hidden = false
        bulle.replaceChildren(
          Object.assign(document.createElement('b'), { textContent: b.titre }),
          document.createElement('br'),
          document.createTextNode(b.detail),
        )
        bulle.style.left = `${Math.min(e.clientX - r.left + 14, r.width - 260)}px`
        bulle.style.top = `${e.clientY - r.top + 14}px`
      } else if (bulle) {
        bulle.hidden = true
      }
      etiquettes.domElement.style.cursor = cible?.userData.bloc.idMission ? 'pointer' : 'grab'
    }
    const surDeplacement = (e: PointerEvent) => surligner(viser(e), e)
    const surAppui = (e: PointerEvent) => {
      appui = { x: e.clientX, y: e.clientY }
    }
    const surRelache = (e: PointerEvent) => {
      const deplace = appui && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) > 5
      appui = null
      if (deplace) return
      const id = viser(e)?.userData.bloc.idMission as number | undefined
      if (id !== undefined) rappels.current.onOuvrirMission(id)
    }
    const surSortie = () => surligner(null)
    const pile = etiquettes.domElement
    pile.addEventListener('pointermove', surDeplacement)
    pile.addEventListener('pointerdown', surAppui)
    pile.addEventListener('pointerup', surRelache)
    pile.addEventListener('pointerleave', surSortie)

    // Taille
    function dimensionner() {
      const largeur = zone!.clientWidth || 600
      const hauteur = Math.min(HAUTEUR_MAX_PX, Math.max(320, Math.round(largeur * 0.6)))
      zone!.style.height = `${hauteur}px`
      rendu.setSize(largeur, hauteur)
      etiquettes.setSize(largeur, hauteur)
      camera.aspect = largeur / hauteur
      camera.updateProjectionMatrix()
    }
    dimensionner()
    const observateurTaille = new ResizeObserver(dimensionner)
    observateurTaille.observe(zone)

    // Thème : les couleurs de la charte changent avec le thème clair ou sombre
    const observateurTheme = new MutationObserver(colorier)
    observateurTheme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const schemaSysteme = window.matchMedia?.('(prefers-color-scheme: dark)')
    schemaSysteme?.addEventListener?.('change', colorier)

    // Boucle de rendu : les blocs montent l'un après l'autre à l'ouverture
    const debut = performance.now()
    rendu.setAnimationLoop((maintenant) => {
      if (!mouvementReduit) {
        for (const mesh of blocs) {
          const attente = (mesh.userData.index as number) * 35
          const t = Math.min(1, Math.max(0, (maintenant - debut - attente) / DUREE_MONTEE_MS))
          mesh.scale.y = Math.max(0.001, 1 - (1 - t) ** 3)
        }
      }
      controles.update()
      rendu.render(scene, camera)
      etiquettes.render(scene, camera)
    })

    return () => {
      rendu.setAnimationLoop(null)
      observateurTaille.disconnect()
      observateurTheme.disconnect()
      schemaSysteme?.removeEventListener?.('change', colorier)
      pile.removeEventListener('pointermove', surDeplacement)
      pile.removeEventListener('pointerdown', surAppui)
      pile.removeEventListener('pointerup', surRelache)
      pile.removeEventListener('pointerleave', surSortie)
      controles.dispose()
      for (const mesh of blocs) {
        mesh.geometry.dispose()
        ;(mesh.material as MeshStandardMaterial).dispose()
      }
      sol.geometry.dispose()
      traits.dispose()
      for (const materiau of materiaux.values()) materiau.dispose()
      rendu.dispose()
      rendu.domElement.remove()
      etiquettes.domElement.remove()
    }
  }, [calendrier, lundi])

  const validees = calendrier.creneaux.filter((c) => c.statut === 'valide').length
  const proposees = calendrier.creneaux.filter((c) => c.statut === 'propose').length

  return (
    <div>
      <div
        ref={conteneur}
        className="scene-3d"
        tabIndex={0}
        role="group"
        aria-label={`Vue 3D du planning : ${validees} créneau(x) validé(s), ${proposees} proposé(s), ${calendrier.indisponibilites.length} indisponibilité(s). La grille de la semaine donne les mêmes informations.`}
      >
        <div ref={info} className="bulle-3d" role="status" hidden />
      </div>
      <p className="small muted">
        Glissez pour tourner, molette ou pincement pour zoomer, cliquez un bloc pour ouvrir la mission.{' '}
        <span className="legende-3d">
          <i className="valide" /> Validée <i className="propose" /> Proposée <i className="indisponible" /> Indisponible
        </span>
      </p>
    </div>
  )
}
