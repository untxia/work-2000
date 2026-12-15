import { useState } from 'react'
import { Lien } from '../../components/Lien'
import {
  contesterReleve,
  exporterLesHeures,
  listerReleves,
  relevesManquants,
  validerReleve,
  type ReleveAgence,
  type StatutReleve,
} from '../../api/releves'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { formatDateHeure, formatPeriode } from '../../lib/format'

const ETATS: Record<StatutReleve, { classe: string; icone: string; libelle: string }> = {
  saisi: { classe: 'warn', icone: '○', libelle: 'À valider' },
  valide: { classe: 'ok', icone: '✔', libelle: 'Validées' },
  conteste: { classe: 'ko', icone: '✖', libelle: 'Contestées' },
}

const heures = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`

function Contestation({ releve, onFermer, onFait }: { releve: ReleveAgence; onFermer: () => void; onFait: () => void }) {
  const [motif, setMotif] = useState('')
  const [erreur, setErreur] = useState<Error>()

  async function contester() {
    setErreur(undefined)
    try {
      await contesterReleve(releve.id_releve, motif.trim())
      onFait()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <Modal titre={`Contester les heures de ${releve.interimaire_nom}`} onFermer={onFermer}>
      {erreur && <ErrorBanner error={erreur} />}
      <div className="champ">
        <label htmlFor="motif-contestation">Motif (la personne le verra)</label>
        <input id="motif-contestation" type="text" maxLength={200} value={motif} onChange={(e) => setMotif(e.target.value)} />
      </div>
      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={onFermer}>
          Annuler
        </button>
        <button type="button" className="btn" disabled={motif.trim() === ''} onClick={contester}>
          Contester
        </button>
      </div>
    </Modal>
  )
}

/**
 * Relevés d'heures : ce que les intérimaires déclarent. On valide ou conteste ; seules les heures validées s'exportent
 * (CSV pour la paie). « Manquants » liste les missions terminées sans heures saisies.
 */
export function RelevesPage() {
  const [filtre, setFiltre] = useState<StatutReleve>('saisi')
  const releves = useAsync(() => listerReleves(filtre), [filtre])
  const manquants = useAsync(relevesManquants, [])
  const [aContester, setAContester] = useState<ReleveAgence>()
  const [erreur, setErreur] = useState<Error>()
  const [du, setDu] = useState('')
  const [au, setAu] = useState('')

  async function agir(action: () => Promise<unknown>) {
    setErreur(undefined)
    try {
      await action()
      releves.reload()
      manquants.reload()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <>
      <div className="entete">
        <h1>Relevés d'heures</h1>
      </div>
      <p className="muted">Les heures déclarées par les intérimaires. Seules les heures validées partent à la paie.</p>
      {erreur && <ErrorBanner error={erreur} />}
      {releves.error && <ErrorBanner error={releves.error} />}

      {manquants.data && manquants.data.length > 0 && (
        <section className="card" aria-labelledby="titre-manquants">
          <h2 id="titre-manquants">Heures non saisies ({manquants.data.length})</h2>
          <ul className="liste-simple">
            {manquants.data.map((m) => (
              <li key={m.id_affectation}>
                <span className="badge warn">
                  <span aria-hidden="true">⚠</span> Manquant
                </span>{' '}
                {m.interimaire_nom} · <Lien to={`/missions/${m.id_mission}`}>{m.metier}</Lien> chez {m.entreprise} ·{' '}
                {formatPeriode(m.debut, m.fin)}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="filtres">
        <div className="champ">
          <label htmlFor="filtre-releve">Afficher</label>
          <select id="filtre-releve" value={filtre} onChange={(e) => setFiltre(e.target.value as StatutReleve)}>
            {(Object.keys(ETATS) as StatutReleve[]).map((s) => (
              <option key={s} value={s}>
                {ETATS[s].libelle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {releves.data?.length === 0 && <div className="card vide">Aucun relevé pour ce filtre.</div>}
      {releves.data && releves.data.length > 0 && (
        <div className="zone-liste">
          <table className="defilante liste-dense">
            <thead>
              <tr>
                <th>Intérimaire</th>
                <th>Mission</th>
                <th>Heures déclarées</th>
                <th>Statut</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {releves.data.map((r) => {
                const e = ETATS[r.statut]
                return (
                  <tr key={r.id_releve}>
                    <td>{r.interimaire_nom}</td>
                    <td>
                      <Lien to={`/missions/${r.id_mission}`}>{r.metier}</Lien>
                      <div className="small muted">{r.entreprise}</div>
                    </td>
                    <td>
                      {formatPeriode(r.debut, r.fin)}
                      <div className="small muted">
                        {heures(r.minutes)} travaillées · prévu {formatPeriode(r.prevu_debut, r.prevu_fin)}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${e.classe}`}>
                        <span aria-hidden="true">{e.icone}</span> {e.libelle}
                      </span>
                      {r.motif_contestation && <div className="small muted">{r.motif_contestation}</div>}
                      {r.valide_le && <div className="small muted">le {formatDateHeure(r.valide_le)}</div>}
                    </td>
                    <td>
                      {r.statut !== 'valide' && (
                        <button type="button" className="btn petit" onClick={() => agir(() => validerReleve(r.id_releve))}>
                          Valider
                        </button>
                      )}{' '}
                      {r.statut === 'saisi' && (
                        <button type="button" className="btn secondaire petit" onClick={() => setAContester(r)}>
                          Contester
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <section className="card" aria-labelledby="titre-export">
        <h2 id="titre-export">Export pour la paie</h2>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="export-du">Du</label>
            <input id="export-du" type="date" value={du} onChange={(e) => setDu(e.target.value)} />
          </div>
          <div className="champ">
            <label htmlFor="export-au">Au (inclus)</label>
            <input id="export-au" type="date" value={au} onChange={(e) => setAu(e.target.value)} />
          </div>
        </div>
        <button type="button" className="btn" disabled={!du || !au} onClick={() => agir(() => exporterLesHeures(du, au))}>
          Exporter les heures validées (CSV)
        </button>
      </section>

      {aContester && (
        <Contestation
          releve={aContester}
          onFermer={() => setAContester(undefined)}
          onFait={() => {
            setAContester(undefined)
            releves.reload()
          }}
        />
      )}
    </>
  )
}
