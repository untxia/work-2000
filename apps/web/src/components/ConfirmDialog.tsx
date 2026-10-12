import { Modal } from './Modal'

interface Props {
  titre: string
  message: string
  libelleConfirmer: string
  onConfirmer: () => void
  onAnnuler: () => void
  enCours?: boolean
}

/** Confirmation avant une action destructrice (charte graphique : toujours confirmer). */
export function ConfirmDialog({ titre, message, libelleConfirmer, onConfirmer, onAnnuler, enCours }: Props) {
  return (
    <Modal titre={titre} onFermer={onAnnuler}>
      <p>{message}</p>
      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={onAnnuler}>
          Annuler
        </button>
        <button type="button" className="btn danger" onClick={onConfirmer} disabled={enCours}>
          {libelleConfirmer}
        </button>
      </div>
    </Modal>
  )
}
