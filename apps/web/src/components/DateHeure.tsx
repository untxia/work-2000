import { useEffect, useState } from 'react'
import { numeroSemaine } from '../lib/calendrier'

const moisCourt = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
const jourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
const dateLongue = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

const deux = (n: number) => String(n).padStart(2, '0')
const majuscule = (s: string) => s.replace(/^./, (c) => c.toUpperCase())

/** Moment de la journée : sert à l'icône (soleil le jour, lune le soir et la nuit) et au libellé. */
export function momentDeLaJournee(maintenant: Date): { icone: 'soleil' | 'lune'; libelle: string } {
  const h = maintenant.getHours()
  if (h >= 5 && h < 12) return { icone: 'soleil', libelle: 'Matin' }
  if (h >= 12 && h < 18) return { icone: 'soleil', libelle: 'Après-midi' }
  if (h >= 18 && h < 22) return { icone: 'lune', libelle: 'Soirée' }
  return { icone: 'lune', libelle: 'Nuit' }
}

/** Salutation qui suit la journée : bonjour le matin, bon après-midi, bonsoir, puis bonne nuit. */
export function salutation(maintenant: Date): string {
  const h = maintenant.getHours()
  if (h >= 5 && h < 12) return 'Bonjour'
  if (h >= 12 && h < 18) return 'Bon après-midi'
  if (h >= 18 && h < 22) return 'Bonsoir'
  return 'Bonne nuit'
}

/**
 * Date et heure de l'en-tête : une tuile de calendrier (mois, numéro du jour, jour de la semaine) et l'heure en
 * grands chiffres, avec les secondes, le numéro de semaine et la salutation (qui change au fil de la journée). L'heure avance chaque
 * seconde ; l'ensemble est caché aux lecteurs d'écran (il changerait sans cesse), qui reçoivent la date en clair.
 */
export function DateHeure({ prenom }: { prenom?: string }) {
  const [maintenant, setMaintenant] = useState(() => new Date())
  useEffect(() => {
    const minuteur = setInterval(() => setMaintenant(new Date()), 1000)
    return () => clearInterval(minuteur)
  }, [])
  const moment = momentDeLaJournee(maintenant)

  return (
    <>
      <span className="sr-only">{majuscule(dateLongue.format(maintenant))}, semaine {numeroSemaine(maintenant)}</span>
      <div className="date-heure" aria-hidden="true">
        <div className="tuile-date">
          <span className="tuile-mois">{moisCourt.format(maintenant)}</span>
          <span className="tuile-jour">{maintenant.getDate()}</span>
          <span className="tuile-semaine">{jourCourt.format(maintenant)}</span>
        </div>
        <div className="bloc-heure">
          <span className="salut">{prenom ? `${salutation(maintenant)} ${prenom}` : salutation(maintenant)}</span>
          <time className="heure" dateTime={maintenant.toISOString()}>
            <span>{deux(maintenant.getHours())}</span>
            <span className="deux-points">:</span>
            <span>{deux(maintenant.getMinutes())}</span>
            <span className="secondes">{deux(maintenant.getSeconds())}</span>
          </time>
          <div className="sous-heure">
            <svg viewBox="0 0 24 24" className={`icone-moment ${moment.icone}`}>
              {moment.icone === 'soleil' ? (
                <>
                  <circle cx="12" cy="12" r="4.5" />
                  <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
                </>
              ) : (
                <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />
              )}
            </svg>
            <span>{moment.libelle} · Semaine {numeroSemaine(maintenant)}</span>
          </div>
        </div>
      </div>
    </>
  )
}
