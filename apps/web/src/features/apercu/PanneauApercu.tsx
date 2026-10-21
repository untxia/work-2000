import { useLayoutEffect, useRef } from 'react'
import type { Apercu } from './chargeurs'

interface Props {
  apercu: Apercu | undefined
  erreur: boolean
  /** Position de la carte survolée : le panneau s'agrandit depuis elle. */
  origine: { x: number; y: number }
}

/**
 * Détail complet d'une fiche, en grand au centre de l'écran. Il défile quand la fiche est longue (molette ou barre,
 * sans faire défiler la page derrière) et reste ouvert tant que le pointeur est sur la carte ou sur lui (voir
 * ApercuSurvol). Caché aux lecteurs d'écran : la fiche complète reste accessible par le lien de la carte.
 */
export function PanneauApercu({ apercu, erreur, origine }: Props) {
  const panneau = useRef<HTMLDivElement>(null)

  // L'animation part du centre de la carte : on place l'origine de la transformation en conséquence.
  useLayoutEffect(() => {
    const el = panneau.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.transformOrigin = `${origine.x - r.left}px ${origine.y - r.top}px`
  }, [origine.x, origine.y, apercu])

  return (
    <div className="apercu-fond" aria-hidden="true">
      <div className="apercu-panneau" ref={panneau}>
        {!apercu && !erreur && <p className="muted">Chargement…</p>}
        {erreur && <p className="muted">Détail indisponible pour le moment.</p>}
        {apercu && (
          <>
            <header className="apercu-entete">
              <h2>{apercu.titre}</h2>
              {apercu.sousTitre && <p className="muted">{apercu.sousTitre}</p>}
              <div className="apercu-pastilles">
                {apercu.pastilles.map((p) => (
                  <span key={p.libelle} className={`badge ${p.ton}`}>
                    {p.libelle}
                  </span>
                ))}
              </div>
            </header>
            <div className="apercu-sections">
              {apercu.sections.map((s) => (
                <section key={s.titre}>
                  <h3>{s.titre}</h3>
                  {s.lignes && (
                    <dl>
                      {s.lignes.map(([intitule, valeur]) => (
                        <div key={intitule}>
                          <dt>{intitule}</dt>
                          <dd>{valeur}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {s.elements &&
                    (s.elements.length > 0 ? (
                      <ul>
                        {s.elements.map((e) => (
                          <li key={e}>{e}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted small">{s.vide}</p>
                    ))}
                </section>
              ))}
            </div>
            <footer className="small muted">Cliquez sur la carte pour ouvrir la fiche complète. La molette fait défiler cet aperçu.</footer>
          </>
        )}
      </div>
    </div>
  )
}
