import { useState, type FormEvent } from 'react'
import type { Perimetre, PerimetreSaisie } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { enEntier, videEnNull } from '../../lib/format'

interface Props {
  /** Périmètre à modifier ; absent pour une création. */
  initial?: Perimetre
  onValider: (saisie: PerimetreSaisie) => Promise<void>
  onAnnuler: () => void
}

/** Formulaire de création ou de modification d'un périmètre de recherche. */
export function PerimetreForm({ initial, onValider, onAnnuler }: Props) {
  const [metier, setMetier] = useState(initial?.metier ?? '')
  const [codeRome, setCodeRome] = useState(initial?.code_rome ?? '')
  const [localisation, setLocalisation] = useState(initial?.localisation ?? '')
  const [rayon, setRayon] = useState(initial?.rayon_km?.toString() ?? '')
  const [experienceMin, setExperienceMin] = useState(initial?.experience_min?.toString() ?? '')
  const [experienceMax, setExperienceMax] = useState(initial?.experience_max?.toString() ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(undefined)
    try {
      await onValider({
        metier: videEnNull(metier),
        code_rome: videEnNull(codeRome),
        localisation: localisation.trim(),
        rayon_km: enEntier(rayon),
        experience_min: enEntier(experienceMin),
        experience_max: enEntier(experienceMax),
        description: videEnNull(description),
      })
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  return (
    <Modal titre={initial ? 'Modifier le périmètre' : 'Créer un périmètre'} onFermer={onAnnuler}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        <div className="grille2">
          <div className="champ">
            <label htmlFor="metier">Métier</label>
            <input id="metier" type="text" value={metier} onChange={(e) => setMetier(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="rome">Code ROME</label>
            <input id="rome" type="text" maxLength={5} value={codeRome} onChange={(e) => setCodeRome(e.target.value)} />
          </div>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="lieu">Lieu *</label>
            <input id="lieu" type="text" required value={localisation} onChange={(e) => setLocalisation(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="rayon">Rayon (km)</label>
            <input id="rayon" type="number" min={0} value={rayon} onChange={(e) => setRayon(e.target.value)} />
          </div>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="exp-min">Expérience minimale (ans)</label>
            <input id="exp-min" type="number" min={0} value={experienceMin} onChange={(e) => setExperienceMin(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="exp-max">Expérience maximale (ans)</label>
            <input id="exp-max" type="number" min={0} value={experienceMax} onChange={(e) => setExperienceMax(e.target.value)} />
          </div>
        </div>
        <div className="champ">
          <label htmlFor="description">Description</label>
          <textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onAnnuler}>
            Annuler
          </button>
          <button type="submit" className="btn" disabled={enCours || localisation.trim() === ''}>
            {initial ? 'Enregistrer' : 'Créer le périmètre'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
