import { useState, type FormEvent } from 'react'
import { listerEntreprises } from '../../api/entreprises'
import type { Mission, MissionSaisie } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { versIso } from '../../lib/format'

interface Props {
  /** Mission à modifier ; absente = création. L'entreprise ne change pas une fois la mission créée. */
  initial?: Mission
  onValider: (saisie: MissionSaisie) => Promise<void>
  onAnnuler: () => void
}

/** Création ou modification d'une mission : entreprise, métier, lieu, dates et nombre de postes. */
export function MissionForm({ initial, onValider, onAnnuler }: Props) {
  const entreprises = useAsync(listerEntreprises, [])
  const [idEntreprise, setIdEntreprise] = useState(String(initial?.id_entreprise ?? ''))
  const [metier, setMetier] = useState(initial?.metier ?? '')
  const [localisation, setLocalisation] = useState(initial?.localisation ?? '')
  const [debut, setDebut] = useState(initial?.date_debut.slice(0, 16) ?? '')
  const [fin, setFin] = useState(initial?.date_fin.slice(0, 16) ?? '')
  const [postes, setPostes] = useState(String(initial?.nombre_postes ?? 1))
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(undefined)
    try {
      await onValider({
        id_entreprise: Number(idEntreprise),
        metier: metier.trim(),
        localisation: localisation.trim(),
        date_debut: versIso(debut),
        date_fin: versIso(fin),
        nombre_postes: Number(postes),
      })
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  return (
    <Modal titre={initial ? "Modifier la mission" : "Créer une mission"} onFermer={onAnnuler}>
      <form onSubmit={soumettre}>
        {entreprises.error && <ErrorBanner error={entreprises.error} />}
        {erreur && <ErrorBanner error={erreur} />}
        <div className="champ">
          <label htmlFor="mission-entreprise">Entreprise utilisatrice *</label>
          <select
            id="mission-entreprise"
            required
            disabled={Boolean(initial)}
            value={idEntreprise}
            onChange={(e) => setIdEntreprise(e.target.value)}
          >
            <option value="">Choisir…</option>
            {entreprises.data?.map((e) => (
              <option key={e.id_entreprise} value={e.id_entreprise}>
                {e.nom}
              </option>
            ))}
          </select>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="mission-metier">Métier *</label>
            <input id="mission-metier" type="text" required value={metier} onChange={(e) => setMetier(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="mission-lieu">Lieu *</label>
            <input
              id="mission-lieu"
              type="text"
              required
              value={localisation}
              onChange={(e) => setLocalisation(e.target.value)}
            />
          </div>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="mission-debut">Début *</label>
            <input id="mission-debut" type="datetime-local" required value={debut} onChange={(e) => setDebut(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="mission-fin">Fin *</label>
            <input id="mission-fin" type="datetime-local" required value={fin} onChange={(e) => setFin(e.target.value)} />
          </div>
        </div>
        <div className="champ">
          <label htmlFor="mission-postes">Nombre de postes</label>
          <input
            id="mission-postes"
            type="number"
            min={1}
            required
            value={postes}
            onChange={(e) => setPostes(e.target.value)}
          />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onAnnuler}>
            Annuler
          </button>
          <button type="submit" className="btn" disabled={enCours}>
            {initial ? 'Enregistrer' : 'Créer la mission'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
