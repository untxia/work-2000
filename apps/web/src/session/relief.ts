/**
 * Effet « relief » de l'interface (profondeur, verre dépoli, cartes inclinées). Actif par défaut ;
 * la personne peut le couper (interrupteur dans la barre du haut). Le choix est gardé dans le navigateur.
 * Les styles sont dans styles/relief.css, activés par l'attribut `data-relief="on"` sur <html>.
 */

const CLE = 'work2000.relief'

export function reliefActif(): boolean {
  try {
    return localStorage.getItem(CLE) !== 'off'
  } catch {
    return true
  }
}

export function appliquerRelief(actif: boolean, racine: HTMLElement = document.documentElement): void {
  if (actif) racine.setAttribute('data-relief', 'on')
  else racine.removeAttribute('data-relief')
}

export function choisirRelief(actif: boolean): void {
  try {
    localStorage.setItem(CLE, actif ? 'on' : 'off')
  } catch {
    // stockage indisponible : le choix vaut pour cette page seulement
  }
  appliquerRelief(actif)
}

/** À appeler au démarrage, avant le premier affichage. */
export function initialiserRelief(): void {
  appliquerRelief(reliefActif())
}
