interface Props {
  affiche: number
  aPlus: boolean
  enCours: boolean
  onChargerPlus: () => void
}

/** Pied de liste : combien d'éléments sont affichés et, s'il y en a d'autres, le bouton pour les charger. */
export function ChargerPlus({ affiche, aPlus, enCours, onChargerPlus }: Props) {
  return (
    <div className="pied-liste">
      <span className="small muted">{affiche} affiché(s)</span>
      {aPlus && (
        <button type="button" className="btn secondaire" disabled={enCours} onClick={onChargerPlus}>
          {enCours ? 'Chargement…' : 'Charger plus'}
        </button>
      )}
    </div>
  )
}
