/**
 * Couleurs du planning : une par **thème** de société (son secteur : boucherie, électricité, maçonnerie…) et une
 * par personne. Stables d'un affichage à l'autre, jamais choisies au hasard.
 *
 * - Thème : les secteurs courants sont regroupés (« Boucherie » et « Alimentaire » ont la même couleur) avec une
 *   couleur fixe, bien distincte des autres ; un secteur inconnu prend une teinte calculée sur son nom, et une société
 *   sans secteur est grise. Pour ajouter un thème : une ligne dans `THEMES`.
 * - Personne : même palette que la pastille d'initiales (components/Avatar.tsx).
 *
 * La couleur n'est jamais seule à porter l'information : l'état (validé, proposé) reste écrit et symbolisé, et la
 * société reste nommée dans chaque case.
 */

const ANGLE_D_OR = 137.508

export interface Theme {
  /** Nom affiché dans la légende. */
  nom: string
  couleur: Couleur
  /** Gris : société sans secteur. */
  neutre?: boolean
}

/** Teinte (0-360), saturation et luminosité (en %). */
type Couleur = [number, number, number]

/**
 * Mots (sans accent, en minuscules) qui rattachent un secteur à un thème, et sa couleur. Les couleurs sont écrites à
 * la main et ne suivent pas une simple suite de teintes : elles varient aussi en luminosité et en saturation (jaune
 * vif, brun sombre, gris ardoise, bleu ciel, bleu profond…) pour qu'on distingue deux sociétés d'un coup d'œil.
 */
const THEMES: { nom: string; mots: string[]; couleur: Couleur }[] = [
  { nom: 'Boucherie et alimentaire', mots: ['boucher', 'charcut', 'aliment', 'boulang', 'patiss', 'fromag', 'viande', 'poisson'], couleur: [0, 75, 45] },
  { nom: 'Maçonnerie et bâtiment', mots: ['macon', 'btp', 'batiment', 'construction', 'gros oeuvre', 'carrel'], couleur: [28, 92, 50] },
  { nom: 'Électricité', mots: ['electric', 'domotique'], couleur: [52, 95, 46] },
  { nom: 'Charpente et menuiserie', mots: ['charpent', 'menuis', 'bois', 'ebenist', 'couvertur'], couleur: [25, 45, 30] },
  { nom: 'Agriculture et espaces verts', mots: ['agricult', 'viticol', 'vigne', 'jardin', 'espaces verts', 'paysag', 'horticul', 'elevage'], couleur: [120, 60, 35] },
  { nom: 'Santé et services', mots: ['sante', 'clinique', 'hopital', 'medic', 'nettoy', 'proprete', 'service'], couleur: [172, 75, 32] },
  { nom: 'Plomberie et chauffage', mots: ['plomb', 'chauff', 'sanitaire', 'climatis'], couleur: [195, 95, 50] },
  { nom: 'Automobile', mots: ['auto', 'garage', 'carrosser', 'mecan'], couleur: [222, 85, 48] },
  { nom: 'Transport et logistique', mots: ['transport', 'logisti', 'demenag', 'entrepot', 'livraison'], couleur: [268, 65, 55] },
  { nom: 'Industrie', mots: ['industri', 'usine', 'soudure', 'aero', 'imprim', 'metall', 'chaudronn'], couleur: [215, 12, 38] },
  { nom: 'Peinture et décoration', mots: ['peintur', 'decor', 'platr'], couleur: [315, 80, 48] },
  { nom: 'Restauration, hôtellerie et tourisme', mots: ['restaur', 'cafe', 'brasserie', 'hotel', 'cuisine', 'tourisme', 'camping', 'thermal'], couleur: [78, 70, 42] },
]

const SANS_THEME: Theme = { nom: 'Sans secteur', couleur: [220, 8, 70], neutre: true }

const sansAccent = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Thème d'un secteur (texte libre de la fiche société) : son nom et sa teinte. */
export function themeDe(secteur: string | null | undefined): Theme {
  const texte = (secteur ?? '').trim()
  if (texte === '') return SANS_THEME
  const normalise = sansAccent(texte)
  const connu = THEMES.find((t) => t.mots.some((mot) => normalise.includes(mot)))
  if (connu) return { nom: connu.nom, couleur: connu.couleur }
  let somme = 0
  for (const c of normalise) somme = (somme * 31 + c.charCodeAt(0)) % 9973
  return { nom: texte, couleur: [somme % 360, 68, 48] }
}

/** Couleur CSS d'un thème, assez soutenue pour un liseré et lisible en fond teinté. */
export function couleurTheme(secteur: string | null | undefined): string {
  const [teinte, saturation, luminosite] = themeDe(secteur).couleur
  return `hsl(${teinte} ${saturation}% ${luminosite}%)`
}

/** Couleur CSS à poser sur un élément : `style={styleCouleur(secteur)}`. */
export function styleCouleur(secteur: string | null | undefined): Record<string, string> {
  return { '--couleur': couleurTheme(secteur) }
}

/** Décalage de teinte de départ de chaque type de personne : intérimaires et candidats n'ont pas les mêmes teintes. */
const DEPART_PERSONNE: Record<string, number> = { interimaire: 20, candidat: 200 }

/**
 * Teinte d'une personne, à partir d'une clé `interimaire:12` ou `candidat:7` (angle d'or sur l'identifiant : les
 * identifiants consécutifs ont des teintes bien séparées). Toute autre clé (un nom) donne une teinte calculée sur
 * le texte.
 */
export function teintePersonne(cle: string): number {
  const m = /^(interimaire|candidat):(\d+)$/.exec(cle)
  if (m) return (((DEPART_PERSONNE[m[1]] + Number(m[2]) * ANGLE_D_OR) % 360) + 360) % 360
  let somme = 0
  for (const c of cle) somme = (somme * 31 + c.charCodeAt(0)) % 9973
  return somme % 360
}

/** Couleur d'une personne (liseré, fond teinté). */
export function couleurPersonne(cle: string): string {
  return `hsl(${teintePersonne(cle).toFixed(0)} 70% 50%)`
}

/** Dégradé de la pastille d'initiales d'une personne. */
export function degradePersonne(cle: string): string {
  const h = teintePersonne(cle)
  return `linear-gradient(145deg, hsl(${h.toFixed(0)} 78% 60%), hsl(${((h + 30) % 360).toFixed(0)} 72% 40%))`
}
