import { useState, type FormEvent } from 'react'
import type { Canal, Entreprise, EntrepriseSaisie } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { videEnNull } from '../../lib/format'
import { CANAUX, LIBELLES_CANAL } from '../../lib/libelles'

interface Props {
  /** Entreprise à modifier ; absente pour une création. */
  initial?: Entreprise
  onValider: (saisie: EntrepriseSaisie) => Promise<void>
  onAnnuler: () => void
}

/** Création ou modification d'une entreprise utilisatrice. */
export function EntrepriseForm({ initial, onValider, onAnnuler }: Props) {
  const [nom, setNom] = useState(initial?.nom ?? '')
  const [secteur, setSecteur] = useState(initial?.secteur ?? '')
  const [localisation, setLocalisation] = useState(initial?.localisation ?? '')
  const [email, setEmail] = useState(initial?.email_contact ?? '')
  const [canal, setCanal] = useState<Canal | ''>(initial?.canal_prefere ?? '')
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(undefined)
    try {
      await onValider({
        nom: nom.trim(),
        secteur: videEnNull(secteur),
        localisation: videEnNull(localisation),
        adresse: initial?.adresse ?? null,
        email_contact: email.trim(),
        canal_prefere: canal === '' ? null : canal,
      })
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  return (
    <Modal titre={initial ? "Modifier l'entreprise" : 'Créer une entreprise'} onFermer={onAnnuler}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        <div className="champ">
          <label htmlFor="ent-nom">Nom *</label>
          <input id="ent-nom" type="text" required value={nom} onChange={(e) => setNom(e.target.value)} />
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="ent-secteur">Secteur</label>
            <input id="ent-secteur" type="text" value={secteur} onChange={(e) => setSecteur(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="ent-ville">Ville</label>
            <input id="ent-ville" type="text" value={localisation} onChange={(e) => setLocalisation(e.target.value)} />
          </div>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="ent-email">Email de contact *</label>
            <input id="ent-email" type="text" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="ent-canal">Canal habituel</label>
            <select id="ent-canal" value={canal} onChange={(e) => setCanal(e.target.value as Canal | '')}>
              <option value="">Aucun</option>
              {CANAUX.map((c) => (
                <option key={c} value={c}>
                  {LIBELLES_CANAL[c]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onAnnuler}>
            Annuler
          </button>
          <button type="submit" className="btn" disabled={enCours}>
            {initial ? 'Enregistrer' : "Créer l'entreprise"}
          </button>
        </div>
      </form>
    </Modal>
  )
}
