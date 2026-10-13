/**
 * Préférences d'accessibilité (écran Paramètres). Chacune est gardée dans le navigateur et appliquée par un
 * attribut `data-*` sur <html> ; les styles correspondants sont dans styles/accessibilite.css.
 *
 * Pour ajouter une préférence : l'ajouter dans PREFERENCES (nom, valeurs, défaut, attribut), puis son style
 * dans styles/accessibilite.css et son réglage dans features/parametres/ParametresPage.tsx.
 */

export const PREFERENCES = {
  /** Taille du texte : toute l'interface suit (les tailles sont en rem). */
  taille: { cle: 'work2000.taille', valeurs: ['normale', 'grande', 'tres-grande'], defaut: 'normale', attribut: 'data-taille' },
  /** Contraste renforcé : texte et bordures plus marqués, ombres atténuées. */
  contraste: { cle: 'work2000.contraste', valeurs: ['normal', 'eleve'], defaut: 'normal', attribut: 'data-contraste' },
  /** Mouvement : « reduit » coupe animations, transitions et inclinaison, quel que soit le système. */
  mouvement: { cle: 'work2000.mouvement', valeurs: ['systeme', 'reduit'], defaut: 'systeme', attribut: 'data-mouvement' },
  /** Visibilité de l'image de fond derrière le contenu : discrète par défaut (l'en-tête garde l'image nette). */
  intensiteFond: { cle: 'work2000.fond.intensite', valeurs: ['discrete', 'moyenne', 'marquee'], defaut: 'discrete', attribut: 'data-fond-intensite' },
  /** Flou de l'image de fond derrière le contenu (l'en-tête reste net). */
  flou: { cle: 'work2000.flou', valeurs: ['leger', 'moyen', 'fort'], defaut: 'moyen', attribut: 'data-flou' },
  /** Aperçu agrandi d'une fiche quand on passe dessus (intérimaires, candidats, entreprises). */
  apercu: { cle: 'work2000.apercu', valeurs: ['oui', 'non'], defaut: 'oui', attribut: 'data-apercu' },
  /** Texte aéré : interligne et espacement des lignes plus généreux, pour faciliter la lecture. */
  espacement: { cle: 'work2000.espacement', valeurs: ['normal', 'large'], defaut: 'normal', attribut: 'data-espacement' },
} as const

export type NomPreference = keyof typeof PREFERENCES
export type ValeurPreference<N extends NomPreference> = (typeof PREFERENCES)[N]['valeurs'][number]

export function lirePreference<N extends NomPreference>(nom: N): ValeurPreference<N> {
  const p = PREFERENCES[nom]
  try {
    const valeur = localStorage.getItem(p.cle)
    if (valeur !== null && (p.valeurs as readonly string[]).includes(valeur)) return valeur as ValeurPreference<N>
  } catch {
    // stockage indisponible : valeur par défaut
  }
  return p.defaut as ValeurPreference<N>
}

export function appliquerPreference<N extends NomPreference>(
  nom: N,
  valeur: ValeurPreference<N>,
  racine: HTMLElement = document.documentElement,
): void {
  const p = PREFERENCES[nom]
  if (valeur === p.defaut) racine.removeAttribute(p.attribut)
  else racine.setAttribute(p.attribut, valeur)
}

export function choisirPreference<N extends NomPreference>(nom: N, valeur: ValeurPreference<N>): void {
  try {
    localStorage.setItem(PREFERENCES[nom].cle, valeur)
  } catch {
    // stockage indisponible : le choix vaut pour cette page seulement
  }
  appliquerPreference(nom, valeur)
}

/** À appeler au démarrage, avant le premier affichage. */
export function initialiserAccessibilite(): void {
  for (const nom of Object.keys(PREFERENCES) as NomPreference[]) {
    appliquerPreference(nom, lirePreference(nom))
  }
}

/** Vrai si l'aperçu au survol est autorisé (réglage « Aperçu au survol » des paramètres). */
export function apercuAutorise(): boolean {
  return document.documentElement.getAttribute('data-apercu') !== 'non'
}

/** Vrai si les animations doivent être coupées : demande du système ou choix dans les paramètres. */
export function mouvementReduit(): boolean {
  if (document.documentElement.getAttribute('data-mouvement') === 'reduit') return true
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}
