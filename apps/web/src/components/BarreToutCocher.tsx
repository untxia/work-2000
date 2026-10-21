interface Props {
  /** Nombre d'éléments qui peuvent être cochés (ceux qui restent à valider). */
  total: number
  cochees: number
  toutCoche: boolean
  onToutCocher: () => void
  onValider: () => void
  /** Ce qu'on valide, pour le texte du bouton (« les formalités », « les propositions »…). */
  libelle?: string
}

/**
 * Barre d'une liste à valider : « Tout cocher » et « Valider la sélection (N) ». Le bouton ne part pas tout seul :
 * l'écran demande une confirmation avant de valider (voir ConfirmDialog).
 */
export function BarreToutCocher({ total, cochees, toutCoche, onToutCocher, onValider, libelle = 'la sélection' }: Props) {
  if (total === 0) return null
  return (
    <div className="barre-liste" role="group" aria-label={`Valider ${libelle}`}>
      <label className="choix">
        <input type="checkbox" checked={toutCoche} onChange={onToutCocher} />
        Tout cocher ({total} à valider)
      </label>
      <button type="button" className="btn" disabled={cochees === 0} onClick={onValider}>
        Valider la sélection ({cochees})
      </button>
    </div>
  )
}
