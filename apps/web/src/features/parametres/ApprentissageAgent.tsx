import { useState } from 'react'
import { lireApprentissage, rejouerHistorique, reinitialiserApprentissage } from '../../api/agent'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatDateHeure } from '../../lib/format'
import { useProfil } from '../../session/Session'

const LIBELLES_DECISION: Record<string, string> = {
  validee: 'propositions validées',
  refusee: 'propositions refusées',
  absence: 'absences',
  reponse_acceptee: '« je suis là » des intérimaires',
  reponse_refusee: '« je ne peux pas » des intérimaires',
}

/** Évolution d'un poids par rapport au départ, en toutes lettres (jamais la couleur seule). */
function Evolution({ depart, poids }: { depart: number; poids: number }) {
  const ecart = Math.round(poids - depart)
  if (ecart === 0) return <span className="muted">inchangé</span>
  return ecart > 0 ? <span>▲ monte de {ecart}</span> : <span>▼ baisse de {-ecart}</span>
}

/**
 * Ce que l'agent a appris tout seul. Il ajuste le poids de ses critères d'après ce que l'agence valide, refuse ou
 * constate (absences, réponses des intérimaires) : sans clé d'API, sans envoi de donnée, sans jeton. Les
 * administrateurs peuvent le faire apprendre de l'historique ou le remettre à zéro.
 */
export function ApprentissageAgent() {
  const { role } = useProfil()
  const etat = useAsync(lireApprentissage, [])
  const [erreur, setErreur] = useState<Error>()
  const [oubli, setOubli] = useState(false)
  const admin = role === 'admin'

  async function agir(action: () => Promise<unknown>) {
    setErreur(undefined)
    try {
      await action()
      etat.reload()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  const a = etat.data
  return (
    <section className="card" aria-labelledby="titre-agent">
      <h2 id="titre-agent">Ce que l'agent a appris</h2>
      <p className="small muted">
        L'agent apprend tout seul de vos décisions (valider, refuser, absences, réponses des intérimaires) pour mieux classer
        les propositions. Aucune clé d'API, aucune donnée envoyée, aucun jeton consommé. Il ne fait que proposer : vous
        validez toujours.
      </p>
      {etat.error && <ErrorBanner error={etat.error} />}
      {erreur && <ErrorBanner error={erreur} />}
      {a && (
        <>
          <p>
            {a.total === 0
              ? "Rien appris pour l'instant : il classe avec ses critères de départ."
              : `${a.total} décision${a.total > 1 ? 's' : ''} apprise${a.total > 1 ? 's' : ''}` +
                (a.derniere ? `, la dernière le ${formatDateHeure(a.derniere)}` : '') +
                ` (${Object.entries(a.decisions)
                  .map(([type, n]) => `${n} ${LIBELLES_DECISION[type] ?? type}`)
                  .join(', ')}).`}
          </p>
          <table>
            <thead>
              <tr>
                <th>Critère</th>
                <th>Départ</th>
                <th>Maintenant</th>
                <th>Évolution</th>
                <th>Vu dans</th>
              </tr>
            </thead>
            <tbody>
              {a.criteres.map((c) => (
                <tr key={c.code}>
                  <td>{c.libelle}</td>
                  <td>{c.depart}</td>
                  <td>
                    <b>{c.poids}</b>
                  </td>
                  <td>
                    <Evolution depart={c.depart} poids={c.poids} />
                  </td>
                  <td>{c.observations} décision{c.observations > 1 ? 's' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {admin && (
            <div className="actions" style={{ marginTop: 'var(--w2k-space-3)' }}>
              <button type="button" className="btn secondaire" onClick={() => agir(rejouerHistorique)}>
                Apprendre de l'historique
              </button>
              <button type="button" className="btn secondaire" onClick={() => setOubli(true)}>
                Tout oublier…
              </button>
            </div>
          )}
        </>
      )}
      {oubli && (
        <ConfirmDialog
          titre="Faire oublier l'agent ?"
          message="Les critères reviennent à leurs poids de départ, l'agent oublie ce qu'il a appris et vos avis sur sa veille sont effacés (les points masqués réapparaissent). Vous pourrez le faire réapprendre de l'historique."
          libelleConfirmer="Tout oublier"
          onConfirmer={() => {
            setOubli(false)
            return agir(reinitialiserApprentissage)
          }}
          onAnnuler={() => setOubli(false)}
        />
      )}
    </section>
  )
}
