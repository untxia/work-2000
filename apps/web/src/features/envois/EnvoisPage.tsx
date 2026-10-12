import { useState } from 'react'
import { changerStatut, listerEnvois } from '../../api/envois'
import type { Envoi, StatutEnvoi } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { ScoreBadge } from '../../components/ScoreBadge'
import { StatutBadge } from '../../components/StatutBadge'
import { useAsync } from '../../hooks/useAsync'
import { formatDateHeure } from '../../lib/format'
import { LIBELLES_CANAL, LIBELLES_STATUT, STATUTS } from '../../lib/libelles'

/** Détail d'un envoi : changement de statut et journal de traçabilité (RGPD). */
function DetailEnvoi({ envoi, onChange }: { envoi: Envoi; onChange: () => void }) {
  const [statut, setStatut] = useState<StatutEnvoi>(envoi.statut)
  const [erreur, setErreur] = useState<Error>()

  async function enregistrer() {
    setErreur(undefined)
    try {
      await changerStatut(envoi.id_envoi, statut)
      onChange()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <aside className="card" aria-label="Détail de l'envoi">
      <h2>Envoi n° {envoi.id_envoi}</h2>
      <p className="small">
        {envoi.candidat_nom} → {envoi.entreprise_nom}
        <br />
        Canal : {LIBELLES_CANAL[envoi.canal]}
      </p>
      {erreur && <ErrorBanner error={erreur} />}
      <div className="champ">
        <label htmlFor="statut-envoi">Statut</label>
        <select id="statut-envoi" value={statut} onChange={(e) => setStatut(e.target.value as StatutEnvoi)}>
          {STATUTS.map((s) => (
            <option key={s} value={s}>
              {LIBELLES_STATUT[s]}
            </option>
          ))}
        </select>
      </div>
      <button type="button" className="btn petit" disabled={statut === envoi.statut} onClick={enregistrer}>
        Enregistrer
      </button>
      <h3 style={{ marginTop: 16 }}>Journal RGPD</h3>
      <pre className="journal">{envoi.log_rgpd ?? 'Aucune entrée.'}</pre>
    </aside>
  )
}

/** Suivi des envois de profils, du plus récent au plus ancien. */
export function EnvoisPage() {
  const [filtre, setFiltre] = useState<StatutEnvoi | ''>('')
  const [selection, setSelection] = useState<number>()
  const { data: envois, error, loading, reload } = useAsync(
    () => listerEnvois(filtre === '' ? undefined : filtre),
    [filtre],
  )
  const choisi = envois?.find((e) => e.id_envoi === selection)

  return (
    <>
      <div className="entete">
        <h1>Envois de profils</h1>
      </div>

      <div className="filtres">
        <div className="champ">
          <label htmlFor="filtre-statut">Statut</label>
          <select id="filtre-statut" value={filtre} onChange={(e) => setFiltre(e.target.value as StatutEnvoi | '')}>
            <option value="">Tous</option>
            {STATUTS.map((s) => (
              <option key={s} value={s}>
                {LIBELLES_STATUT[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <ErrorBanner error={error} />}
      {loading && !envois && <p className="muted">Chargement…</p>}
      {envois?.length === 0 && <div className="card vide">Aucun envoi pour ce filtre.</div>}

      {envois && envois.length > 0 && (
        <div className="grille2" style={{ gridTemplateColumns: choisi ? '2fr 1fr' : '1fr', alignItems: 'start' }}>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Candidat</th>
                <th>Entreprise</th>
                <th>Canal</th>
                <th>Score</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {envois.map((e) => (
                <tr key={e.id_envoi} className={e.id_envoi === selection ? 'selection' : undefined}>
                  <td>{formatDateHeure(e.date_envoi)}</td>
                  <td>
                    <button type="button" className="deplier" onClick={() => setSelection(e.id_envoi)}>
                      {e.candidat_nom}
                    </button>
                  </td>
                  <td>{e.entreprise_nom}</td>
                  <td>{LIBELLES_CANAL[e.canal]}</td>
                  <td>{e.score !== null ? <ScoreBadge score={e.score} /> : '—'}</td>
                  <td>
                    <StatutBadge statut={e.statut} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {choisi && <DetailEnvoi key={`${choisi.id_envoi}-${choisi.statut}`} envoi={choisi} onChange={reload} />}
        </div>
      )}
    </>
  )
}
