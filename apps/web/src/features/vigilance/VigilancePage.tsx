import { useState } from 'react'
import { donnerUnAvis, envoyerLeRecapitulatif, lireVigilance, type Constat } from '../../api/agent'
import { EtatVide } from '../../components/EtatVide'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Lien } from '../../components/Lien'
import { useAsync } from '../../hooks/useAsync'
import { useProfil } from '../../session/Session'

const LIENS: Record<string, string> = { interimaire: '/interimaires', candidat: '/candidats', mission: '/missions' }

/** Urgence en toutes lettres (jamais la couleur seule) ; c'est l'API qui la décide. */
const URGENCES: Record<Constat['urgence'], { classe: string; texte: string }> = {
  urgent: { classe: 'ko', texte: '⚠ Urgent' },
  important: { classe: 'warn', texte: '● Important' },
  a_prevoir: { classe: 'neutre', texte: '○ À prévoir' },
}

/**
 * Veille de l'agent : il passe tout Vyra en revue (dossiers, contrats et formalités, RGPD, planning) et liste ce qui
 * demande une action, du plus urgent au moins urgent, avec ce qu'il propose de faire. Il n'agit pas lui-même. Vos retours
 * (« Utile », « Pas pertinent ») lui apprennent ce qui compte pour l'agence, sans API ni jeton.
 */
export function VigilancePage() {
  const { role } = useProfil()
  const veille = useAsync(lireVigilance, [])
  const [categorie, setCategorie] = useState<string>('toutes')
  const [erreur, setErreur] = useState<Error>()
  const [merci, setMerci] = useState<string>()
  const [enCours, setEnCours] = useState<string>()

  async function avis(c: Constat, valeur: 'utile' | 'inutile') {
    setErreur(undefined)
    setEnCours(c.cle)
    try {
      await donnerUnAvis(c.cle, c.type, valeur)
      setMerci(valeur === 'utile' ? "Noté : l'agent mettra ce genre de point plus en avant." : 'Masqué 30 jours : l’agent en tiendra compte.')
      veille.reload()
    } catch (e) {
      setErreur(e as Error)
    } finally {
      setEnCours(undefined)
    }
  }

  async function recapitulatif() {
    setErreur(undefined)
    try {
      const r = await envoyerLeRecapitulatif()
      setMerci(
        r.envoye
          ? `✔ Récapitulatif envoyé (${r.points} point${r.points > 1 ? 's' : ''} urgent${r.points > 1 ? 's' : ''}) à ${r.destinataires.join(', ')}.`
          : (r.raison ?? "Aucun mail envoyé."),
      )
    } catch (e) {
      setErreur(e as Error)
    }
  }

  const v = veille.data
  const visibles = v?.constats.filter((c) => categorie === 'toutes' || c.categorie === categorie) ?? []

  return (
    <>
      <div className="entete">
        <h1>Veille de l'agent</h1>
        {role === 'admin' && (
          <div className="actions">
            <button type="button" className="btn secondaire" onClick={recapitulatif}>
              Envoyer les urgences par mail
            </button>
          </div>
        )}
      </div>
      <p className="muted">
        L'agent passe tout le logiciel en revue : dossiers, contrats et formalités, RGPD, planning. Il propose, vous décidez.
        Dites-lui si un point est utile ou pas pertinent : il apprend ce qui compte pour vous.
      </p>
      {veille.error && <ErrorBanner error={veille.error} />}
      {erreur && <ErrorBanner error={erreur} />}
      {merci && (
        <div className="info" role="status">
          {merci}
        </div>
      )}
      {veille.loading && !v && <p className="muted">L'agent fait le tour…</p>}

      {v && (
        <div className="choix-ligne" role="group" aria-label="Catégories">
          <button type="button" className={categorie === 'toutes' ? 'btn petit' : 'btn secondaire petit'} aria-pressed={categorie === 'toutes'} onClick={() => setCategorie('toutes')}>
            Tout ({v.constats.length})
          </button>
          {Object.entries(v.categories).map(([code, libelle]) => (
            <button
              key={code}
              type="button"
              className={categorie === code ? 'btn petit' : 'btn secondaire petit'}
              aria-pressed={categorie === code}
              onClick={() => setCategorie(code)}
            >
              {libelle} ({v.par_categorie[code] ?? 0})
            </button>
          ))}
        </div>
      )}

      {v && visibles.length === 0 && <EtatVide texte="✔ Rien à signaler ici : tout est en ordre." />}

      {visibles.length > 0 && (
        <ul className="liste-tableau veille">
          {visibles.map((c) => (
            <li key={c.cle} className="card">
              <div>
                <div>
                  <span className={`badge ${URGENCES[c.urgence].classe}`}>{URGENCES[c.urgence].texte}</span>{' '}
                  <span className="small muted">{c.libelle}</span>
                </div>
                <b>
                  <Lien to={`${LIENS[c.cible]}/${c.id_cible}`}>{c.titre}</Lien>
                </b>
                <div className="small">{c.detail}</div>
                <div className="small">
                  <span aria-hidden="true">→ </span>Proposition de l'agent : {c.action}
                </div>
              </div>
              <span className="actions">
                <button type="button" className="btn secondaire petit" disabled={enCours === c.cle} onClick={() => avis(c, 'utile')}>
                  Utile
                </button>
                {c.masquable ? (
                  <button type="button" className="btn secondaire petit" disabled={enCours === c.cle} onClick={() => avis(c, 'inutile')}>
                    Pas pertinent
                  </button>
                ) : (
                  <span className="small muted">Obligation légale : reste affichée jusqu'à ce qu'elle soit faite</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
