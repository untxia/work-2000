import { useState } from 'react'
import { choisirTeinteEntreprise, teinteChoisie, teinteEntreprise } from '../lib/couleurs'

/** Teintes proposées : douze, régulièrement réparties sur le cercle des couleurs. */
const TEINTES = Array.from({ length: 12 }, (_, i) => i * 30)

/**
 * Choix de la couleur d'une entreprise dans le planning. Le choix est mémorisé dans ce navigateur
 * (voir lib/couleurs.ts) ; « Automatique » revient à la couleur calculée sur l'identifiant.
 */
export function CouleurEntreprise({ idEntreprise }: { idEntreprise: number }) {
  const [choisie, setChoisie] = useState(() => teinteChoisie(idEntreprise))

  function choisir(teinte: number | null) {
    choisirTeinteEntreprise(idEntreprise, teinte)
    setChoisie(teinte ?? undefined)
  }

  return (
    <div className="couleur-entreprise" role="group" aria-label="Couleur dans le planning">
      <button type="button" className="btn secondaire petit" aria-pressed={choisie === undefined} onClick={() => choisir(null)}>
        {choisie === undefined ? '✔ ' : ''}Automatique
      </button>
      {TEINTES.map((teinte) => (
        <button
          key={teinte}
          type="button"
          className="pastille-teinte"
          style={{ background: `hsl(${teinte} 68% 48%)` }}
          aria-label={`Teinte ${teinte} degrés`}
          aria-pressed={choisie === teinte}
          onClick={() => choisir(teinte)}
        >
          {choisie === teinte ? '✔' : ''}
        </button>
      ))}
      <span className="pastille-societe" style={{ background: `hsl(${teinteEntreprise(idEntreprise).toFixed(0)} 68% 48%)` }} aria-hidden="true" />
    </div>
  )
}
