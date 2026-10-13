import { useEffect, useState } from 'react'

const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** Heure en direct, à la seconde. Le texte est caché aux lecteurs d'écran (il changerait à chaque seconde). */
export function Horloge() {
  const [maintenant, setMaintenant] = useState(() => new Date())
  useEffect(() => {
    const minuteur = setInterval(() => setMaintenant(new Date()), 1000)
    return () => clearInterval(minuteur)
  }, [])
  return (
    <time className="horloge" dateTime={maintenant.toISOString()} aria-hidden="true">
      {heure.format(maintenant)}
    </time>
  )
}
