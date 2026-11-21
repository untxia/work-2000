import { useEffect, useState } from 'react'
import { banderoleDe, saisonDu, SAISONS } from '../lib/saisons'
import { EVENEMENT_SAISON, lireChoixSaison } from '../session/saison'
import { Scene } from './saison/Scenes'

/**
 * Décor de saison de l'en-tête : une scène illustrée et animée par mois (un avion, ou le traîneau en décembre, tire une
 * banderole avec le message du mois ; des passants traversent ; neige, feuilles, feux d'artifice ou vagues selon la
 * saison). Décoratif : caché aux lecteurs d'écran et sans effet sur les clics. Avec « animations réduites », seul le
 * message reste, immobile ; le choix « Aucun » des Paramètres l'enlève.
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
  const texte = banderoleDe(saison, maintenant)
  return (
    <div className="decor-saison" data-saison={saison.cle} aria-hidden="true">
      <Scene cle={saison.cle} texte={texte} embleme={saison.embleme} />
      <span className="saison-message">{texte}</span>
    </div>
  )
}
