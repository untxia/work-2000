import { useState, type FormEvent } from 'react'
import { signalerAbsence, type ResultatAbsence } from '../../api/missions'
import type { Affectation } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'

interface Props {
  affectation: Affectation
  onFermer: () => void
  onFait: (resultat: ResultatAbsence) => void
}

/**
 * Absence ou annulation d'un intérimaire : le créneau est libéré et l'agent peut proposer un remplaçant.
 * Le remplaçant n'est que proposé : il apparaît dans « À valider ».
 */
export function AbsenceDialog({ affectation, onFermer, onFait }: Props) {
  const [motif, setMotif] = useState('')
  const [remplacer, setRemplacer] = useState(true)
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(undefined)
    try {
      onFait(await signalerAbsence(affectation.id_affectation, motif.trim() || null, remplacer))
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  return (
    <Modal titre={`Signaler une absence — ${affectation.interimaire_nom}`} onFermer={onFermer}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        <p>
          Le créneau de {affectation.interimaire_nom} sur la mission « {affectation.mission_metier} » est libéré. Les
          formalités (DPAE, contrats) non transmises sont annulées.
        </p>
        <div className="champ">
          <label htmlFor="motif-absence">Motif (facultatif)</label>
          <input id="motif-absence" type="text" value={motif} onChange={(e) => setMotif(e.target.value)} />
        </div>
        <label className="choix">
          <input type="checkbox" checked={remplacer} onChange={(e) => setRemplacer(e.target.checked)} />
          Faire proposer un remplaçant par l'agent
        </label>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="btn danger" disabled={enCours}>
            Signaler l'absence
          </button>
        </div>
      </form>
    </Modal>
  )
}
