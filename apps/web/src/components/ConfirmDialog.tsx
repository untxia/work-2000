import { useState } from 'react'
import { Modal } from './Modal'

interface Props {
  titre: string
  message: string
  libelleConfirmer: string
  onConfirmer: () => void
  onAnnuler: () => void
  enCours?: boolean
  /**
   * Double validation pour une action irréversible : phrase à cocher (« Je confirme… ») avant que le
   * bouton de confirmation ne devienne actif.
   */
  confirmation?: string
}

/** Confirmation avant une action destructrice (charte graphique : toujours confirmer). */
export function ConfirmDialog({
  titre,
  message,
  libelleConfirmer,
  onConfirmer,
  onAnnuler,
  enCours,
  confirmation,
}: Props) {
  const [coche, setCoche] = useState(false)
  const bloque = enCours || (confirmation !== undefined && !coche)

  return (
    <Modal titre={titre} onFermer={onAnnuler}>
      <p>{message}</p>
      {confirmation !== undefined && (
        <label className="choix">
          <input type="checkbox" checked={coche} onChange={(e) => setCoche(e.target.checked)} />
          {confirmation}
        </label>
      )}
      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={onAnnuler}>
          Annuler
        </button>
        <button type="button" className="btn danger" onClick={onConfirmer} disabled={bloque}>
          {libelleConfirmer}
        </button>
      </div>
    </Modal>
  )
}
