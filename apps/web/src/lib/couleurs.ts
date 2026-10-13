/**
 * Couleurs du planning : une par entreprise, une par personne. Stables d'un affichage à l'autre (calculées sur
 * l'identifiant ou le nom), jamais choisies au hasard.
 *
 * - Entreprise : la teinte avance de l'« angle d'or » (137,5°) à chaque identifiant, ce qui sépare bien les
 *   teintes de deux entreprises voisines. La couleur est une chaîne CSS `hsl(...)` à poser dans `--couleur`.
 * - Personne : même palette que la pastille d'initiales (components/Avatar.tsx).
 *
 * La couleur n'est jamais seule à porter l'information : l'état (validé, proposé) reste écrit et symbolisé.
 */

const ANGLE_D_OR = 137.508
/** Décalage de départ : la première entreprise n'est pas verte (le vert est déjà celui de « validé »). */
const DEPART = 200

const CLE_CHOIX = 'work2000.couleurs.entreprises'
let choix: Record<string, number> | undefined

/**
 * Teintes choisies à la main (fiche de l'entreprise). Limite : elles sont mémorisées dans ce navigateur, pas
 * partagées entre les utilisateurs ; sans choix, la couleur automatique s'applique.
 */
function teintesChoisies(): Record<string, number> {
  if (choix === undefined) {
    try {
      choix = JSON.parse(localStorage.getItem(CLE_CHOIX) ?? '{}') as Record<string, number>
    } catch {
      choix = {}
    }
  }
  return choix
}

/** Fixe la teinte (0–359) d'une entreprise, ou la remet en automatique avec `null`. */
export function choisirTeinteEntreprise(idEntreprise: number, teinte: number | null): void {
  const suivant = { ...teintesChoisies() }
  if (teinte === null) delete suivant[idEntreprise]
  else suivant[idEntreprise] = ((Math.round(teinte) % 360) + 360) % 360
  choix = suivant
  try {
    localStorage.setItem(CLE_CHOIX, JSON.stringify(suivant))
  } catch {
    // le choix vaut pour cette session seulement
  }
}

/** Teinte choisie à la main pour cette entreprise, s'il y en a une. */
export function teinteChoisie(idEntreprise: number): number | undefined {
  return teintesChoisies()[idEntreprise]
}

export function teinteEntreprise(idEntreprise: number): number {
  return teinteChoisie(idEntreprise) ?? (((DEPART + idEntreprise * ANGLE_D_OR) % 360) + 360) % 360
}

/** Couleur CSS d'une entreprise, assez soutenue pour un liseré et assez neutre pour un fond teinté. */
export function couleurEntreprise(idEntreprise: number): string {
  return `hsl(${teinteEntreprise(idEntreprise).toFixed(0)} 68% 48%)`
}

/** Couleur CSS à poser sur un élément : `style={styleCouleur(id)}`. */
export function styleCouleur(idEntreprise: number): Record<string, string> {
  return { '--couleur': couleurEntreprise(idEntreprise) }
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
