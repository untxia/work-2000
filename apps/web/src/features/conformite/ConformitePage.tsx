import { useState } from 'react'
import { Lien } from '../../components/Lien'
import { enregistrerPrevenance, listerEcheances, preparerPrevenance, purger, type Echeance } from '../../api/rgpd'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatDate } from '../../lib/format'
import { useProfil } from '../../session/Session'

const LIBELLES_TYPE = { candidat: 'Candidat', interimaire: 'Intérimaire' } as const

function lienFiche(e: Echeance) {
  // Les candidats n'ont pas encore d'écran de fiche : seul l'intérimaire est cliquable.
  return e.type === 'interimaire' ? <Lien to={`/interimaires/${e.id}`}>{e.nom}</Lien> : e.nom
}

/**
 * Conservation des données personnelles : qui prévenir avant suppression, et qui peut être supprimé.
 * La suppression est irréversible : elle passe toujours par une confirmation.
 */
export function ConformitePage() {
  const profil = useProfil()
  const { data, error, loading, reload } = useAsync(listerEcheances, [])
  const [confirmation, setConfirmation] = useState(false)
  const [message, setMessage] = useState<string>()
  const [erreurAction, setErreurAction] = useState<Error>()

  async function agir(action: () => Promise<string>) {
    setErreurAction(undefined)
    setMessage(undefined)
    try {
      setMessage(await action())
      reload()
    } catch (e) {
      setErreurAction(e as Error)
    } finally {
      setConfirmation(false)
    }
  }

  const prevenir = (e: Echeance) =>
    agir(async () => {
      await enregistrerPrevenance(e.type, e.id)
      return `${e.nom} est enregistré(e) comme prévenu(e). Suppression possible à partir du ${formatDate(
        new Date(Date.now() + (data?.preavis_jours ?? 0) * 86_400_000).toISOString(),
      )}.`
    })

  const preparer = (e: Echeance) =>
    agir(async () => {
      await preparerPrevenance(e.type, e.id)
      return `Message de prévenance préparé pour ${e.nom} : validez-le dans « Messages ». La prévenance sera enregistrée à l'envoi.`
    })

  const supprimer = () =>
    agir(async () => {
      const supprimes = await purger(false)
      return `${supprimes.length} personne${supprimes.length > 1 ? 's' : ''} supprimée${supprimes.length > 1 ? 's' : ''} (anonymisée${supprimes.length > 1 ? 's' : ''}).`
    })

  return (
    <>
      <div className="entete">
        <h1>Conformité RGPD</h1>
      </div>
      <p className="muted">
        Une personne sans contact depuis {data ? Math.round(data.retention_jours / 365) : 2} ans est supprimée, après
        une prévenance envoyée au moins {data?.preavis_jours ?? 30} jours avant. Tout nouveau contact remet le délai à
        zéro.
      </p>

      {error && <ErrorBanner error={error} />}
      {erreurAction && <ErrorBanner error={erreurAction} />}
      {message && <div className="info">{message}</div>}
      {loading && !data && <p className="muted">Chargement…</p>}

      {data && (
        <>
          <section aria-labelledby="titre-prevenir">
            <h2 id="titre-prevenir">À prévenir ({data.a_prevenir.length})</h2>
            <p className="small muted">
              Préparez le message de prévenance puis validez-le dans « Messages » : la prévenance est enregistrée à
              l'envoi et le délai de préavis démarre. « Déjà prévenu » sert si la personne l'a été autrement.
            </p>
            {data.a_prevenir.length === 0 ? (
              <div className="card vide">Personne à prévenir.</div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Personne</th>
                    <th>Type</th>
                    <th>Dernier contact</th>
                    <th>Suppression possible dès le</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.a_prevenir.map((e) => (
                    <tr key={`${e.type}-${e.id}`}>
                      <td>{lienFiche(e)}</td>
                      <td>{LIBELLES_TYPE[e.type]}</td>
                      <td>{formatDate(e.dernier_contact)}</td>
                      <td>{formatDate(e.suppression_possible_le)}</td>
                      <td>
                        <button type="button" className="btn petit" onClick={() => preparer(e)}>
                          Préparer le message
                        </button>{' '}
                        <button type="button" className="btn secondaire petit" onClick={() => prevenir(e)}>
                          Déjà prévenu
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section aria-labelledby="titre-supprimer" style={{ marginTop: 24 }}>
            <h2 id="titre-supprimer">À supprimer ({data.a_supprimer.length})</h2>
            <p className="small muted">
              Prévenance échue : ces personnes peuvent être anonymisées. L'historique des envois et du planning est
              conservé, sans identité.
            </p>
            {data.a_supprimer.length === 0 ? (
              <div className="card vide">Aucune suppression en attente.</div>
            ) : (
              <>
                <table>
                  <thead>
                    <tr>
                      <th>Personne</th>
                      <th>Type</th>
                      <th>Dernier contact</th>
                      <th>Prévenance le</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.a_supprimer.map((e) => (
                      <tr key={`${e.type}-${e.id}`}>
                        <td>{lienFiche(e)}</td>
                        <td>{LIBELLES_TYPE[e.type]}</td>
                        <td>{formatDate(e.dernier_contact)}</td>
                        <td>{e.prevenu_le ? formatDate(e.prevenu_le) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {profil.role === 'admin' ? (
                  <p>
                    <button type="button" className="btn danger" onClick={() => setConfirmation(true)}>
                      Supprimer ces {data.a_supprimer.length} personne{data.a_supprimer.length > 1 ? 's' : ''}…
                    </button>
                  </p>
                ) : (
                  <p className="small muted">La suppression définitive est réservée aux administrateurs.</p>
                )}
              </>
            )}
          </section>
        </>
      )}

      {confirmation && data && (
        <ConfirmDialog
          titre="Supprimer définitivement"
          message={`${data.a_supprimer.length} personne(s) seront anonymisées : identité, coordonnées, RIB, numéro de sécurité sociale et pièces effacés. Cette action est irréversible.`}
          confirmation={`Je confirme la suppression définitive de ${data.a_supprimer.length} personne(s)`}
          libelleConfirmer="Supprimer définitivement"
          onConfirmer={supprimer}
          onAnnuler={() => setConfirmation(false)}
        />
      )}
    </>
  )
}
