interface Props {
  nombre: number
  /** Nom de ce qui est sélectionné, au pluriel (« candidats »). */
  pluriel: string
  onExporter: () => void
  onMessage?: () => void
  onVider: () => void
}

/** Barre d'actions groupées d'une liste : ce qu'on peut faire d'un coup sur les lignes cochées. */
export function BarreSelection({ nombre, pluriel, onExporter, onMessage, onVider }: Props) {
  if (nombre === 0) return null
  return (
    <div className="barre-selection" role="region" aria-label="Actions sur la sélection">
      <b>
        {nombre} {pluriel} sélectionné{nombre > 1 ? 's' : ''}
      </b>
      <button type="button" className="btn secondaire" onClick={onExporter}>
        Exporter (Excel)
      </button>
      {onMessage && (
        <button type="button" className="btn" onClick={onMessage}>
          Envoyer un message
        </button>
      )}
      <button type="button" className="btn secondaire" onClick={onVider}>
        Tout désélectionner
      </button>
    </div>
  )
}
