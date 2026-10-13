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

export function teinteEntreprise(idEntreprise: number): number {
  return (((DEPART + idEntreprise * ANGLE_D_OR) % 360) + 360) % 360
}

/** Couleur CSS d'une entreprise, assez soutenue pour un liseré et assez neutre pour un fond teinté. */
export function couleurEntreprise(idEntreprise: number): string {
  return `hsl(${teinteEntreprise(idEntreprise).toFixed(0)} 68% 48%)`
}

/** Couleur CSS à poser sur un élément : `style={styleCouleur(id)}`. */
export function styleCouleur(idEntreprise: number): Record<string, string> {
  return { '--couleur': couleurEntreprise(idEntreprise) }
}
