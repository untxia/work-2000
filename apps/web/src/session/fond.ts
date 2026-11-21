/**
 * Image de fond de l'application, floutée derrière le contenu. L'en-tête n'est pas concerné : il garde son propre
 * habillage et son décor de saison.
 *
 * Trois choix, gardés dans le navigateur (écran Paramètres) :
 * - `illustration` : l'illustration Vyra (`IMAGE_PAR_DEFAUT`, une équipe au travail) ;
 * - `photo`        : une photo choisie par l'utilisateur, réduite puis gardée sur cet appareil ;
 * - `aucun`        : pas d'image.
 *
 * Pour livrer une photo avec le logiciel : déposer le fichier dans `apps/web/public/fond/` et changer
 * `IMAGE_PAR_DEFAUT`. Les images sont appliquées par la variable CSS `--fond-image` (styles/fond.css).
 */

export type ModeFond = 'illustration' | 'photo' | 'aucun'

export const IMAGE_PAR_DEFAUT = '/fond/equipe.svg'
const CLE_MODE = 'work2000.fond'
const CLE_PHOTO = 'work2000.fond.photo'
const MODES: readonly ModeFond[] = ['illustration', 'photo', 'aucun']
/** Plus grand côté d'une photo gardée : assez pour un écran large, assez petit pour tenir dans le navigateur. */
export const COTE_MAX_PX = 1600

export function lireModeFond(): ModeFond {
  try {
    const valeur = localStorage.getItem(CLE_MODE)
    if ((MODES as readonly string[]).includes(valeur ?? '')) {
      // « photo » sans photo enregistrée n'a pas de sens : retour à l'illustration
      if (valeur === 'photo' && !lirePhoto()) return 'illustration'
      return valeur as ModeFond
    }
  } catch {
    // stockage indisponible : valeur par défaut
  }
  return 'illustration'
}

export function lirePhoto(): string | null {
  try {
    return localStorage.getItem(CLE_PHOTO)
  } catch {
    return null
  }
}

export function appliquerFond(mode: ModeFond, racine: HTMLElement = document.documentElement): void {
  const image = mode === 'photo' ? lirePhoto() : mode === 'illustration' ? IMAGE_PAR_DEFAUT : null
  if (!image) {
    racine.removeAttribute('data-fond')
    racine.style.removeProperty('--fond-image')
    return
  }
  racine.setAttribute('data-fond', mode)
  racine.style.setProperty('--fond-image', `url("${image}")`)
}

export function choisirFond(mode: ModeFond): void {
  try {
    localStorage.setItem(CLE_MODE, mode)
  } catch {
    // stockage indisponible : le choix vaut pour cette page seulement
  }
  appliquerFond(mode)
}

/** Dimensions d'une image réduite pour que son plus grand côté ne dépasse pas `max` (jamais agrandie). */
export function dimensionsReduites(largeur: number, hauteur: number, max = COTE_MAX_PX): { largeur: number; hauteur: number } {
  const plusGrand = Math.max(largeur, hauteur)
  if (plusGrand <= max) return { largeur, hauteur }
  const facteur = max / plusGrand
  return { largeur: Math.round(largeur * facteur), hauteur: Math.round(hauteur * facteur) }
}

/** Erreur dont le message est destiné à l'utilisateur. */
export class ErreurPhoto extends Error {}

/**
 * Réduit la photo choisie, la garde dans le navigateur et la met en fond.
 * Lève `ErreurPhoto` si le fichier n'est pas une image lisible ou si le navigateur n'a plus de place.
 */
export async function enregistrerPhoto(fichier: File): Promise<void> {
  if (!fichier.type.startsWith('image/')) throw new ErreurPhoto("Ce fichier n'est pas une image.")
  const url = URL.createObjectURL(fichier)
  try {
    const image = await new Promise<HTMLImageElement>((resoudre, rejeter) => {
      const img = new Image()
      img.onload = () => resoudre(img)
      img.onerror = () => rejeter(new ErreurPhoto("Impossible de lire cette image."))
      img.src = url
    })
    const { largeur, hauteur } = dimensionsReduites(image.naturalWidth, image.naturalHeight)
    const toile = document.createElement('canvas')
    toile.width = largeur
    toile.height = hauteur
    const contexte = toile.getContext('2d')
    if (!contexte) throw new ErreurPhoto("Ce navigateur ne sait pas réduire l'image.")
    contexte.drawImage(image, 0, 0, largeur, hauteur)
    const donnees = toile.toDataURL('image/jpeg', 0.75)
    try {
      localStorage.setItem(CLE_PHOTO, donnees)
    } catch {
      throw new ErreurPhoto("Pas assez de place dans le navigateur pour garder cette photo : choisissez-en une plus légère.")
    }
    choisirFond('photo')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function supprimerPhoto(): void {
  try {
    localStorage.removeItem(CLE_PHOTO)
  } catch {
    // rien à supprimer
  }
  choisirFond('illustration')
}

/** À appeler au démarrage, avant le premier affichage. */
export function initialiserFond(): void {
  appliquerFond(lireModeFond())
}
