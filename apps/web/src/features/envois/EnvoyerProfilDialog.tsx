import { useState } from 'react'
import { listerInterdictions, obtenirCandidat } from '../../api/candidats'
import { listerEntreprises } from '../../api/entreprises'
import { creerEnvoi } from '../../api/envois'
import type { Canal, CandidatClasse, Perimetre } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { ScoreBadge } from '../../components/ScoreBadge'
import { useAsync } from '../../hooks/useAsync'
import { CANAUX, LIBELLES_CANAL } from '../../lib/libelles'

interface Props {
  candidat: CandidatClasse
  perimetre: Perimetre
  onFermer: () => void
  /** Reçoit le message de confirmation à afficher. */
  onEnvoye: (message: string) => void
}

interface Verification {
  libelle: string
  ok: boolean
}

/**
 * Envoi d'un profil à une entreprise. Les vérifications affichées sont celles que l'on peut faire
 * à l'avance ; le doublon et le seuil de score sont contrôlés par l'API à l'envoi, et sa réponse
 * est affichée telle quelle.
 */
export function EnvoyerProfilDialog({ candidat, perimetre, onFermer, onEnvoye }: Props) {
  const entreprises = useAsync(listerEntreprises, [])
  const fiche = useAsync(() => obtenirCandidat(candidat.id_candidat), [candidat.id_candidat])
  const interdictions = useAsync(() => listerInterdictions(candidat.id_candidat), [candidat.id_candidat])

  const [idEntreprise, setIdEntreprise] = useState('')
  const [canal, setCanal] = useState<Canal>('email')
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  const entreprise = entreprises.data?.find((e) => String(e.id_entreprise) === idEntreprise)

  /** Le canal habituel de l'entreprise est proposé par défaut ; il reste modifiable. */
  function choisirEntreprise(valeur: string) {
    setIdEntreprise(valeur)
    const choisie = entreprises.data?.find((e) => String(e.id_entreprise) === valeur)
    if (choisie?.canal_prefere) setCanal(choisie.canal_prefere)
  }

  const chargement = [entreprises, fiche, interdictions].find((c) => c.error)?.error
  const verifications: Verification[] = []
  if (fiche.data) {
    verifications.push({ libelle: 'Consentement du candidat', ok: fiche.data.consentement_envoi })
  }
  if (entreprise && interdictions.data) {
    verifications.push({
      libelle: 'Aucune interdiction chez cette entreprise',
      ok: !interdictions.data.some((i) => i.id_entreprise === entreprise.id_entreprise),
    })
    verifications.push({
      libelle: entreprise.accepte_profils
        ? "L'entreprise accepte les profils"
        : `L'entreprise refuse les profils${entreprise.motif_refus ? ` : ${entreprise.motif_refus}` : ''}`,
      ok: entreprise.accepte_profils,
    })
  }
  const bloque = verifications.some((v) => !v.ok)

  async function envoyer() {
    if (!entreprise) return
    setEnCours(true)
    setErreur(undefined)
    try {
      await creerEnvoi({
        id_candidat: candidat.id_candidat,
        id_entreprise: entreprise.id_entreprise,
        id_perimetre: perimetre.id_perimetre,
        canal,
      })
      onEnvoye(`Profil de ${candidat.prenom} ${candidat.nom} envoyé à ${entreprise.nom}.`)
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  return (
    <Modal titre="Envoyer le profil" onFermer={onFermer}>
      <p>
        <b>
          {candidat.prenom} {candidat.nom}
        </b>{' '}
        · <ScoreBadge score={candidat.score} />
        <br />
        <span className="small muted">
          Périmètre : {perimetre.metier ?? 'Sans métier'} — {perimetre.localisation}
        </span>
      </p>

      {chargement && <ErrorBanner error={chargement} />}

      <div className="champ">
        <label htmlFor="entreprise">Entreprise utilisatrice</label>
        <select id="entreprise" value={idEntreprise} onChange={(e) => choisirEntreprise(e.target.value)}>
          <option value="">Choisir…</option>
          {entreprises.data?.map((e) => (
            <option key={e.id_entreprise} value={e.id_entreprise}>
              {e.nom}
            </option>
          ))}
        </select>
      </div>

      <div className="champ">
        <span className="libelle" id="canal">
          Canal
        </span>
        <div className="choix-ligne" role="radiogroup" aria-labelledby="canal">
          {CANAUX.map((c) => (
            <label key={c} className="choix">
              <input type="radio" name="canal" checked={canal === c} onChange={() => setCanal(c)} />
              {LIBELLES_CANAL[c]}
            </label>
          ))}
        </div>
      </div>

      <h3>Vérifications</h3>
      <ul className="verifs">
        {verifications.map((v) => (
          <li key={v.libelle} className={v.ok ? 'ok' : 'ko'}>
            <span aria-hidden="true">{v.ok ? '✔' : '✖'}</span>
            <span className={v.ok ? undefined : 'ko'}>{v.libelle}</span>
          </li>
        ))}
        <li className="muted">Profil déjà envoyé, score au-dessus du seuil : contrôlés à l'envoi.</li>
      </ul>
      {bloque && (
        <div className="alerte" role="alert">
          <span aria-hidden="true">✖</span>
          Envoi impossible : corrigez le point signalé ci-dessus.
        </div>
      )}

      {erreur && <ErrorBanner error={erreur} />}

      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={onFermer}>
          Annuler
        </button>
        <button type="button" className="btn" disabled={!entreprise || bloque || enCours} onClick={envoyer}>
          Envoyer le profil
        </button>
      </div>
    </Modal>
  )
}
