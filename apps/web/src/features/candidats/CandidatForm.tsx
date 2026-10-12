import { useState, type FormEvent } from 'react'
import type { Candidat, CandidatSaisie, Canal } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { enEntier, videEnNull } from '../../lib/format'
import { CANAUX, DISPONIBILITES, LIBELLES_CANAL } from '../../lib/libelles'

interface Props {
  /** Candidat à modifier ; absent pour une création. */
  initial?: Candidat
  /** En modification, l'email n'est pas fourni : il ne se change pas. */
  onValider: (saisie: Partial<CandidatSaisie>) => Promise<void>
  onAnnuler: () => void
}

/** Création ou modification d'un candidat. */
export function CandidatForm({ initial, onValider, onAnnuler }: Props) {
  const [prenom, setPrenom] = useState(initial?.prenom ?? '')
  const [nom, setNom] = useState(initial?.nom ?? '')
  const [email, setEmail] = useState(initial?.email ?? '')
  const [telephone, setTelephone] = useState(initial?.telephone ?? '')
  const [localisation, setLocalisation] = useState(initial?.localisation ?? '')
  const [disponibilite, setDisponibilite] = useState(initial?.statut_disponibilite ?? 'indisponible')
  const [experience, setExperience] = useState(initial?.experience_annees?.toString() ?? '')
  const [metier, setMetier] = useState(initial?.metier ?? '')
  const [titre, setTitre] = useState(initial?.titre_poste ?? '')
  const [codeRome, setCodeRome] = useState(initial?.code_rome ?? '')
  const [canal, setCanal] = useState<Canal | ''>(initial?.canal_prefere ?? '')
  const [consentement, setConsentement] = useState(initial?.consentement_envoi ?? false)
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  const modification = initial !== undefined
  // Une valeur déjà enregistrée hors liste reste sélectionnable.
  const disponibilites = DISPONIBILITES.includes(disponibilite) ? DISPONIBILITES : [...DISPONIBILITES, disponibilite]

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(undefined)
    const saisie: Partial<CandidatSaisie> = {
      prenom: prenom.trim(),
      nom: nom.trim(),
      telephone: videEnNull(telephone),
      localisation: localisation.trim(),
      statut_disponibilite: disponibilite,
      experience_annees: enEntier(experience),
      metier: videEnNull(metier),
      titre_poste: videEnNull(titre),
      code_rome: videEnNull(codeRome),
      canal_prefere: canal === '' ? null : canal,
      consentement_envoi: consentement,
    }
    if (!modification) saisie.email = email.trim()
    try {
      await onValider(saisie)
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  return (
    <Modal titre={modification ? 'Modifier le candidat' : 'Créer un candidat'} onFermer={onAnnuler}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        <div className="grille2">
          <div className="champ">
            <label htmlFor="cand-prenom">Prénom *</label>
            <input id="cand-prenom" type="text" required value={prenom} onChange={(e) => setPrenom(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="cand-nom">Nom *</label>
            <input id="cand-nom" type="text" required value={nom} onChange={(e) => setNom(e.target.value)} />
          </div>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="cand-email">Email *</label>
            <input
              id="cand-email"
              type="text"
              required
              disabled={modification}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="champ">
            <label htmlFor="cand-tel">Téléphone</label>
            <input id="cand-tel" type="text" value={telephone} onChange={(e) => setTelephone(e.target.value)} />
          </div>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="cand-ville">Ville *</label>
            <input
              id="cand-ville"
              type="text"
              required
              value={localisation}
              onChange={(e) => setLocalisation(e.target.value)}
            />
          </div>
          <div className="champ">
            <label htmlFor="cand-dispo">Disponibilité</label>
            <select id="cand-dispo" value={disponibilite} onChange={(e) => setDisponibilite(e.target.value)}>
              {disponibilites.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="cand-metier">Métier</label>
            <input id="cand-metier" type="text" value={metier} onChange={(e) => setMetier(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="cand-titre">Intitulé du poste</label>
            <input id="cand-titre" type="text" value={titre} onChange={(e) => setTitre(e.target.value)} />
          </div>
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="cand-rome">Code ROME</label>
            <input
              id="cand-rome"
              type="text"
              maxLength={5}
              value={codeRome}
              onChange={(e) => setCodeRome(e.target.value)}
            />
          </div>
          <div className="champ">
            <label htmlFor="cand-exp">Expérience (ans)</label>
            <input
              id="cand-exp"
              type="number"
              min={0}
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
            />
          </div>
        </div>
        <div className="champ">
          <label htmlFor="cand-canal">Canal habituel</label>
          <select id="cand-canal" value={canal} onChange={(e) => setCanal(e.target.value as Canal | '')}>
            <option value="">Aucun</option>
            {CANAUX.map((c) => (
              <option key={c} value={c}>
                {LIBELLES_CANAL[c]}
              </option>
            ))}
          </select>
        </div>
        <label className="choix">
          <input type="checkbox" checked={consentement} onChange={(e) => setConsentement(e.target.checked)} />
          Accepte que son profil soit proposé à des entreprises
        </label>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onAnnuler}>
            Annuler
          </button>
          <button type="submit" className="btn" disabled={enCours}>
            {modification ? 'Enregistrer' : 'Créer le candidat'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
