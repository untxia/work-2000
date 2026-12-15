/** Le lien du portail porte son jeton dans le fragment (`#acces=…`) : il n'est jamais envoyé au serveur par la navigation. */
const CLE = 'vyra.portail'

/** Lit le jeton dans l'adresse, le garde le temps de l'onglet et retire le fragment de la barre d'adresse. */
export function jetonDuPortail(): string | null {
  const dansLAdresse = new URLSearchParams(window.location.hash.slice(1)).get('acces')
  try {
    if (dansLAdresse) {
      sessionStorage.setItem(CLE, dansLAdresse)
      window.history.replaceState(null, '', window.location.pathname)
      return dansLAdresse
    }
    return sessionStorage.getItem(CLE)
  } catch {
    return dansLAdresse
  }
}
