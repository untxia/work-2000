import { useEffect, useState, type CSSProperties } from 'react'
import { messageDe, saisonDu, SAISONS } from '../lib/saisons'
import { EVENEMENT_SAISON, lireChoixSaison } from '../session/saison'

/** Nombre de glyphes qui bougent dans l'en-tête (la moitié sur téléphone, voir styles/saison.css). */
const NOMBRE = 16

/**
 * Décor de saison de l'en-tête : des glyphes animés qui tombent, montent ou flottent, et un message court (bonne année,
 * Pâques, octobre rose, Noël…). Décoratif : caché aux lecteurs d'écran, sans effet sur les clics, coupé par le réglage
 * « animations réduites » et par le choix « Aucun » des Paramètres. Positions et rythmes sont calculés, jamais aléatoires :
 * le décor est le même à chaque affichage.
 */
export function DecorSaison() {
  const [choix, setChoix] = useState(lireChoixSaison)
  useEffect(() => {
    const relire = () => setChoix(lireChoixSaison())
    window.addEventListener(EVENEMENT_SAISON, relire)
    return () => window.removeEventListener(EVENEMENT_SAISON, relire)
  }, [])
  if (choix === 'aucun') return null

  const maintenant = new Date()
  const saison = choix === 'auto' ? saisonDu(maintenant) : SAISONS[choix]
  return (
    <div className="decor-saison" data-saison={saison.cle} data-mouvement-saison={saison.mouvement} aria-hidden="true">
      {Array.from({ length: NOMBRE }, (_, k) => {
        const style = {
          '--x': `${(k * 37 + 7) % 100}%`,
          '--delai': `${-((k * 1.3) % 9).toFixed(1)}s`,
          '--duree': `${(7 + (k % 5) * 1.6).toFixed(1)}s`,
          '--taille': `${(0.9 + (k % 4) * 0.35).toFixed(2)}rem`,
        } as CSSProperties
        return (
          <span key={k} className="particule" style={style}>
            {saison.glyphes[k % saison.glyphes.length]}
          </span>
        )
      })}
      <span className="saison-message">{messageDe(saison, maintenant)}</span>
    </div>
  )
}
