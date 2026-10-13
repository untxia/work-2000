import { useState, type FormEvent } from 'react'
import { refuserProfils } from '../../api/entreprises'
import type { Entreprise } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'

/** Refus de recevoir des profils : motif facultatif, puis tout envoi vers l'entreprise est bloqué. */
export function RefusDialog({ entreprise, onFermer, onRefuse }: { entreprise: Entreprise; onFermer: () => void; onRefuse: () => void }) {
  const [motif, setMotif] = useState('')
  const [erreur, setErreur] = useState<Error>()

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    try {
      await refuserProfils(entreprise.id_entreprise, motif.trim() || null)
      onRefuse()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <Modal titre={`Refuser les profils — ${entreprise.nom}`} onFermer={onFermer}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        <p>Tout envoi de profil vers cette entreprise sera bloqué tant que vous ne la réactivez pas.</p>
        <div className="champ">
          <label htmlFor="motif-refus">Motif (facultatif)</label>
          <input id="motif-refus" type="text" value={motif} onChange={(e) => setMotif(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="btn danger">
            Refuser les profils
          </button>
        </div>
      </form>
    </Modal>
  )
}
