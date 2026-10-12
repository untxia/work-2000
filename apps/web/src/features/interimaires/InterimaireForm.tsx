import { useState, type FormEvent } from 'react'
import type { Canal, Interimaire, InterimaireSaisie } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { videEnNull } from '../../lib/format'
import { CANAUX, LIBELLES_CANAL } from '../../lib/libelles'

interface Props {
  /** Intérimaire à modifier ; absent pour une création. */
  initial?: Interimaire
  /** En modification, RIB et numéro de sécu laissés vides sont omis : ils restent inchangés. */
  onValider: (saisie: Partial<InterimaireSaisie>) => Promise<void>
  onAnnuler: () => void
}

/** Création ou modification d'un intérimaire. RIB et numéro de sécu sont saisis mais jamais réaffichés. */
export function InterimaireForm({ initial, onValider, onAnnuler }: Props) {
  const [prenom, setPrenom] = useState(initial?.prenom ?? '')
  const [nom, setNom] = useState(initial?.nom ?? '')
  const [email, setEmail] = useState(initial?.email ?? '')
  const [telephone, setTelephone] = useState(initial?.telephone ?? '')
  const [localisation, setLocalisation] = useState(initial?.localisation ?? '')
  const [canal, setCanal] = useState<Canal | ''>(initial?.canal_prefere ?? '')
  const [consentement, setConsentement] = useState(initial?.consentement_contact ?? false)
  const [permis, setPermis] = useState(initial?.permis_conduire ?? '')
  const [rib, setRib] = useState('')
  const [numeroSecu, setNumeroSecu] = useState('')
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(undefined)
    const saisie: Partial<InterimaireSaisie> = {
      prenom: prenom.trim(),
      nom: nom.trim(),
      telephone: videEnNull(telephone),
      localisation: videEnNull(localisation),
      canal_prefere: canal === '' ? null : canal,
      consentement_contact: consentement,
      permis_conduire: videEnNull(permis),
    }
    if (!initial) saisie.email = email.trim()
    if (rib.trim() !== '') saisie.rib = rib.trim()
    if (numeroSecu.trim() !== '') saisie.numero_secu = numeroSecu.trim()
    try {
      await onValider(saisie)
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  const modification = initial !== undefined
  const indice = modification ? 'Laisser vide pour ne pas changer' : undefined

  return (
    <Modal titre={modification ? "Modifier l'intérimaire" : 'Créer un intérimaire'} onFermer={onAnnuler}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        <div className="grille2">
          <div className="champ">
            <label htmlFor="prenom">Prénom *</label>
            <input id="prenom" type="text" required value={prenom} onChange={(e) => setPrenom(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="nom">Nom *</label>
            <input id="nom" type="text" required value={nom} onChange={(e) => setNom(e.target.value)} />
          </div>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="email">Email *</label>
            <input
              id="email"
              type="text"
              required
              disabled={modification}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="champ">
            <label htmlFor="telephone">Téléphone</label>
            <input id="telephone" type="text" value={telephone} onChange={(e) => setTelephone(e.target.value)} />
          </div>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="ville">Ville</label>
            <input id="ville" type="text" value={localisation} onChange={(e) => setLocalisation(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="canal-habituel">Canal habituel</label>
            <select id="canal-habituel" value={canal} onChange={(e) => setCanal(e.target.value as Canal | '')}>
              <option value="">Aucun</option>
              {CANAUX.map((c) => (
                <option key={c} value={c}>
                  {LIBELLES_CANAL[c]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="champ">
          <label htmlFor="permis">Permis de conduire (catégories)</label>
          <input id="permis" type="text" value={permis} onChange={(e) => setPermis(e.target.value)} />
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="rib">RIB (IBAN)</label>
            <input
              id="rib"
              type="text"
              autoComplete="off"
              placeholder={indice}
              value={rib}
              onChange={(e) => setRib(e.target.value)}
            />
          </div>
          <div className="champ">
            <label htmlFor="secu">Numéro de sécurité sociale</label>
            <input
              id="secu"
              type="text"
              autoComplete="off"
              placeholder={indice}
              value={numeroSecu}
              onChange={(e) => setNumeroSecu(e.target.value)}
            />
          </div>
        </div>
        <p className="small muted">
          Le RIB et le numéro de sécurité sociale sont chiffrés et ne sont jamais réaffichés en clair.
        </p>
        <label className="choix">
          <input type="checkbox" checked={consentement} onChange={(e) => setConsentement(e.target.checked)} />
          Accepte d'être contacté
        </label>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onAnnuler}>
            Annuler
          </button>
          <button type="submit" className="btn" disabled={enCours}>
            {modification ? 'Enregistrer' : "Créer l'intérimaire"}
          </button>
        </div>
      </form>
    </Modal>
  )
}
