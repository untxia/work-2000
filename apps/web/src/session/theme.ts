/**
 * Thème de l'interface : suit le système par défaut, ou clair / sombre au choix de la personne.
 * Les couleurs de chaque thème sont dans brand/tokens.css, activées par l'attribut `data-theme`.
 * Le choix est gardé dans le navigateur ; `?theme=clair` ou `?theme=sombre` dans l'adresse l'impose.
 */

export type Theme = 'systeme' | 'clair' | 'sombre'

const CLE = 'work2000.theme'
const THEMES: readonly Theme[] = ['systeme', 'clair', 'sombre']
const ATTRIBUT: Record<Exclude<Theme, 'systeme'>, string> = { clair: 'light', sombre: 'dark' }

function estTheme(valeur: string | null): valeur is Theme {
  return valeur !== null && (THEMES as readonly string[]).includes(valeur)
}

export function lireTheme(): Theme {
  try {
    const valeur = localStorage.getItem(CLE)
    return estTheme(valeur) ? valeur : 'systeme'
  } catch {
    return 'systeme'
  }
}

export function appliquerTheme(theme: Theme, racine: HTMLElement = document.documentElement): void {
  if (theme === 'systeme') racine.removeAttribute('data-theme')
  else racine.setAttribute('data-theme', ATTRIBUT[theme])
}

export function choisirTheme(theme: Theme): void {
  try {
    localStorage.setItem(CLE, theme)
  } catch {
    // stockage indisponible : le thème s'applique pour cette page seulement
  }
  appliquerTheme(theme)
}

/** À appeler au démarrage, avant le premier affichage. */
export function initialiserTheme(adresse: string = window.location.search): void {
  const demande = new URLSearchParams(adresse).get('theme')
  if (estTheme(demande)) choisirTheme(demande)
  else appliquerTheme(lireTheme())
}
