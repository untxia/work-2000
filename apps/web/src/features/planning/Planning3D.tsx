import { useEffect, useRef } from 'react'
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import type { Calendrier } from '../../api/types'
import { disposerPlanning, type Bloc3D } from '../../lib/planning3d'
import { mouvementReduit } from '../../session/accessibilite'

interface Props {
  calendrier: Calendrier
  /** Premier jour de la période affichée (minuit). */
  debut: Date
  onOuvrirMission: (idMission: number) => void
  /** Appelé quand le navigateur ne sait pas afficher de 3D : l'écran revient à la grille. */
  onIndisponible: () => void
}

const jourSemaine = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })
const HAUTEUR_MAX_PX = 560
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

function role(b: Bloc3D): Role {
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
 * La grille reste la vue de référence (lecteurs d'écran, clavier) ; cette vue est un plus.
 *
 * Performance, pensée pour un mois entier (centaines de blocs) sur téléphone :
 * - tous les blocs sont **une seule instance de maillage** : un seul appel de dessin ;
 * - le rendu n'a lieu que quand quelque chose change (caméra, survol, montée des blocs) ;
 * - l'ombre n'est recalculée que pendant la montée des blocs, pas quand la caméra bouge ;
 * - la définition de l'écran est plafonnée (1,75) et le lissage coupé sur les écrans très denses.
 */
export function Planning3D({ calendrier, debut, onOuvrirMission, onIndisponible }: Props) {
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

    const ratio = Math.min(window.devicePixelRatio || 1, 1.75)
    let rendu: WebGLRenderer
    try {
      rendu = new WebGLRenderer({ antialias: ratio < 1.5, alpha: true, powerPreference: 'high-performance' })
    } catch {
      rappels.current.onIndisponible()
      return
    }

    const sansMouvement = mouvementReduit()
    const disposition = disposerPlanning(calendrier, debut)
    const { blocs } = disposition
    const centre = new Vector3(disposition.largeur / 2, 0, disposition.profondeur / 2)

    const scene = new Scene()
    const camera = new PerspectiveCamera(38, 1, 0.1, 400)
    let distance = 20 // recalculée par cadrer() dès que la taille de la zone est connue

    rendu.setPixelRatio(ratio)
    rendu.shadowMap.enabled = true
    rendu.shadowMap.type = PCFSoftShadowMap
    rendu.shadowMap.autoUpdate = false // recalculée seulement quand les blocs bougent
    rendu.domElement.className = 'toile-3d'
    zone.appendChild(rendu.domElement)

    const etiquettes = new CSS2DRenderer()
    etiquettes.domElement.className = 'etiquettes-3d'
    zone.appendChild(etiquettes.domElement)

    // État de rendu à la demande
    let sale = true
    let ombreAJour = false
    const demander = () => {
      sale = true
    }

    const controles = new OrbitControls(camera, etiquettes.domElement)
    controles.target.copy(centre)
    controles.enableDamping = true
    controles.maxPolarAngle = Math.PI / 2 - 0.06
    controles.minDistance = 4
    controles.maxDistance = 400
    controles.addEventListener('change', demander)
    controles.listenToKeyEvents(zone)

    scene.add(new AmbientLight(0xffffff, 0.85))
    const soleil = new DirectionalLight(0xffffff, 1.5)
    soleil.position.set(centre.x - 8, 18, centre.z + 12)
    soleil.castShadow = true
    soleil.shadow.mapSize.set(1024, 1024)
    const etendue = Math.max(disposition.largeur, disposition.profondeur) / 2 + 4
    Object.assign(soleil.shadow.camera, { left: -etendue, right: etendue, top: etendue, bottom: -etendue })
    soleil.shadow.camera.far = 80
    soleil.target.position.copy(centre)
    scene.add(soleil, soleil.target)

    // Sol et traits de séparation des jours
    const sol = new Mesh(
      new PlaneGeometry(disposition.largeur + 2, Math.max(disposition.profondeur, 3) + 2),
      new MeshStandardMaterial({ roughness: 0.9 }),
    )
    sol.rotation.x = -Math.PI / 2
    sol.position.set(centre.x, -0.001, centre.z)
    sol.receiveShadow = true
    scene.add(sol)

    const points: number[] = []
    for (let j = 0; j <= disposition.largeur; j++) {
      points.push(j, 0.002, -0.5, j, 0.002, disposition.profondeur + 0.5)
    }
    const traits = new BufferGeometry()
    traits.setAttribute('position', new Float32BufferAttribute(points, 3))
    const matTrait = new LineBasicMaterial()
    scene.add(new LineSegments(traits, matTrait))

    // Libellés : le jour de la semaine et le numéro pour une semaine, le numéro seul pour un mois
    const court = disposition.largeur > 10
    for (let j = 0; j < disposition.largeur; j++) {
      const jour = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + j)
      const e = etiquette(court ? String(jour.getDate()) : jourSemaine.format(jour), 'jour')
      e.position.set(j + 0.5, 0, -0.9)
      scene.add(e)
    }
    for (const ligne of disposition.lignes) {
      const e = etiquette(ligne.nom, 'personne')
      e.position.set(-0.4, 0, ligne.z)
      scene.add(e)
    }

    // Tous les blocs : une seule instance, un seul appel de dessin
    const geometrieBloc = new BoxGeometry(1, 1, 1)
    const materiauBloc = new MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 })
    const instances = new InstancedMesh(geometrieBloc, materiauBloc, Math.max(blocs.length, 1))
    instances.count = blocs.length
    instances.castShadow = true
    instances.receiveShadow = true
    scene.add(instances)

    const matrice = new Matrix4()
    const rotationNulle = new Quaternion()
    const position = new Vector3()
    const echelle = new Vector3()
    function poserBloc(i: number, montee: number) {
      const b = blocs[i]
      const h = Math.max(0.001, b.hauteur * montee)
      position.set(b.x, h / 2, b.z)
      echelle.set(Math.max(b.largeur - 0.06, 0.05), h, b.profondeur)
      matrice.compose(position, rotationNulle, echelle)
      instances.setMatrixAt(i, matrice)
    }
    blocs.forEach((_, i) => poserBloc(i, sansMouvement ? 1 : 0))
    instances.instanceMatrix.needsUpdate = true

    const couleurs = new Map<Role, Color>()
    /** Couleur d'un bloc : celle de son entreprise (éclaircie s'il est seulement proposé), grise pour une indisponibilité. */
    function couleurBloc(b: Bloc3D): Color {
      if (b.couleur) {
        const c = new Color(b.couleur)
        return b.statut === 'propose' ? c.offsetHSL(0, -0.2, 0.18) : c
      }
      return couleurs.get(role(b))!
    }
    function colorier() {
      for (const nom of Object.keys(COULEURS) as Role[]) couleurs.set(nom, couleur(nom))
      ;(sol.material as MeshStandardMaterial).color = couleurs.get('sol')!
      matTrait.color = couleurs.get('trait')!
      blocs.forEach((b, i) => instances.setColorAt(i, couleurBloc(b)))
      if (instances.instanceColor) instances.instanceColor.needsUpdate = true
      demander()
    }
    colorier()

    // Survol et clic
    const rayon = new Raycaster()
    const pointeur = new Vector2()
    const eclairci = new Color()
    let survole = -1
    let appui: { x: number; y: number } | null = null

    function viser(e: PointerEvent): number {
      const r = zone!.getBoundingClientRect()
      pointeur.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      rayon.setFromCamera(pointeur, camera)
      return rayon.intersectObject(instances, false)[0]?.instanceId ?? -1
    }
    function surligner(i: number, e?: PointerEvent) {
      if (i !== survole) {
        if (survole >= 0) instances.setColorAt(survole, couleurBloc(blocs[survole]))
        if (i >= 0) instances.setColorAt(i, eclairci.copy(couleurBloc(blocs[i])).offsetHSL(0, 0, 0.12))
        if (instances.instanceColor) instances.instanceColor.needsUpdate = true
        survole = i
        demander()
      }
      const bulle = info.current
      if (!bulle) return
      if (i >= 0 && e) {
        const b = blocs[i]
        const r = zone!.getBoundingClientRect()
        bulle.hidden = false
        bulle.replaceChildren(
          Object.assign(document.createElement('b'), { textContent: b.titre }),
          document.createElement('br'),
          document.createTextNode(b.detail),
        )
        bulle.style.left = `${Math.max(0, Math.min(e.clientX - r.left + 14, r.width - 260))}px`
        bulle.style.top = `${e.clientY - r.top + 14}px`
      } else {
        bulle.hidden = true
      }
      etiquettes.domElement.style.cursor = i >= 0 && blocs[i].idMission !== undefined ? 'pointer' : 'grab'
    }
    const surDeplacement = (e: PointerEvent) => surligner(viser(e), e)
    const surAppui = (e: PointerEvent) => {
      appui = { x: e.clientX, y: e.clientY }
    }
    const surRelache = (e: PointerEvent) => {
      const deplace = appui !== null && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) > 5
      appui = null
      if (deplace) return
      const i = viser(e)
      const id = i >= 0 ? blocs[i].idMission : undefined
      if (id !== undefined) rappels.current.onOuvrirMission(id)
    }
    const surSortie = () => surligner(-1)
    const pile = etiquettes.domElement
    pile.addEventListener('pointermove', surDeplacement)
    pile.addEventListener('pointerdown', surAppui)
    pile.addEventListener('pointerup', surRelache)
    pile.addEventListener('pointerleave', surSortie)

    /** Place la caméra pour que toute la période tienne dans la zone, de face et un peu en hauteur. */
    function cadrer() {
      const demiVertical = (camera.fov * Math.PI) / 360
      const demiHorizontal = Math.atan(Math.tan(demiVertical) * camera.aspect)
      const pourLargeur = (disposition.largeur / 2 + 1) / Math.tan(demiHorizontal)
      const pourProfondeur = (disposition.profondeur / 2 + 2) / Math.tan(demiVertical)
      distance = Math.max(pourLargeur, pourProfondeur, 9) * 1.12
      camera.position.set(centre.x - distance * 0.06, distance * 0.62, centre.z + distance * 0.78)
      controles.maxDistance = distance * 2.5
      controles.update()
    }

    // Taille
    let cadre = false
    function dimensionner() {
      const largeur = zone!.clientWidth || 600
      const hauteur = Math.min(HAUTEUR_MAX_PX, Math.max(320, Math.round(largeur * 0.6)))
      zone!.style.height = `${hauteur}px`
      rendu.setSize(largeur, hauteur)
      etiquettes.setSize(largeur, hauteur)
      camera.aspect = largeur / hauteur
      camera.updateProjectionMatrix()
      if (!cadre) {
        cadre = true
        cadrer()
      }
      demander()
    }
    dimensionner()
    const observateurTaille = new ResizeObserver(dimensionner)
    observateurTaille.observe(zone)

    // Thème : les couleurs de la charte changent avec le thème clair ou sombre
    const observateurTheme = new MutationObserver(colorier)
    observateurTheme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const schemaSysteme = window.matchMedia?.('(prefers-color-scheme: dark)')
    schemaSysteme?.addEventListener?.('change', colorier)

    // Boucle : ne dessine que si quelque chose a changé ; les blocs montent l'un après l'autre à l'ouverture
    const debutAnimation = performance.now()
    const dureeTotale = DUREE_MONTEE_MS + blocs.length * 12
    let monte = sansMouvement
    rendu.setAnimationLoop((maintenant) => {
      if (!monte) {
        const ecoule = maintenant - debutAnimation
        blocs.forEach((_, i) => {
          const t = Math.min(1, Math.max(0, (ecoule - i * 12) / DUREE_MONTEE_MS))
          poserBloc(i, 1 - (1 - t) ** 3)
        })
        instances.instanceMatrix.needsUpdate = true
        rendu.shadowMap.needsUpdate = true
        monte = ecoule >= dureeTotale
        sale = true
      } else if (!ombreAJour) {
        rendu.shadowMap.needsUpdate = true // une dernière fois, blocs en place
        ombreAJour = true
        sale = true
      }
      controles.update()
      if (sale) {
        sale = false
        rendu.render(scene, camera)
        etiquettes.render(scene, camera)
      }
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
      controles.removeEventListener('change', demander)
      controles.dispose()
      instances.dispose()
      geometrieBloc.dispose()
      materiauBloc.dispose()
      sol.geometry.dispose()
      ;(sol.material as MeshStandardMaterial).dispose()
      traits.dispose()
      matTrait.dispose()
      rendu.dispose()
      rendu.domElement.remove()
      etiquettes.domElement.remove()
    }
  }, [calendrier, debut])

  const validees = calendrier.creneaux.filter((c) => c.statut === 'valide').length
  const proposees = calendrier.creneaux.filter((c) => c.statut === 'propose').length

  return (
    <div>
      <div
        ref={conteneur}
        className="scene-3d"
        tabIndex={0}
        role="group"
        aria-label={`Vue 3D du planning : ${validees} créneau(x) validé(s), ${proposees} proposé(s), ${calendrier.indisponibilites.length} indisponibilité(s). La grille donne les mêmes informations.`}
      >
        <div ref={info} className="bulle-3d" role="status" hidden />
      </div>
      <p className="small muted">
        Glissez pour tourner, molette ou pincement pour zoomer, cliquez un bloc pour ouvrir la mission. Une couleur par entreprise ; plus clair = proposé ; gris = indisponible.
      </p>
    </div>
  )
}
