/**
 * Décor de saison de l'en-tête : automatique selon la date, coupé, ou une saison choisie pour l'essayer.
 * Le choix est gardé dans le navigateur ; un évènement prévient l'en-tête quand il change.
 */
import { SAISONS, type ChoixSaison } from '../lib/saisons'

const CLE = 'work2000.saison'
export const EVENEMENT_SAISON = 'vyra:saison'

export function lireChoixSaison(): ChoixSaison {
  try {
    const valeur = localStorage.getItem(CLE)
    if (valeur === 'aucun' || (valeur && valeur in SAISONS)) return valeur as ChoixSaison
  } catch {
    // stockage indisponible : décor automatique
  }
  return 'auto'
}

export function choisirSaison(choix: ChoixSaison): void {
  try {
    if (choix === 'auto') localStorage.removeItem(CLE)
    else localStorage.setItem(CLE, choix)
  } catch {
    // le choix vaut pour cette page seulement
  }
  window.dispatchEvent(new Event(EVENEMENT_SAISON))
}
