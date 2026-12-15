import { useState, type FormEvent } from 'react'
import {
  annulerUnBesoin,
  contesterLesHeures,
  exprimerUnBesoin,
  missionsDuPortail,
  monEntreprise,
  relevesDuPortail,
  validerLesHeures,
  type MissionPortail,
  type RelevePortail,
} from '../../api/portail'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { formatDate, formatPeriode, versIso } from '../../lib/format'
import { jetonDuPortail } from './jetonPortail'

const heures = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`

const ETATS_MISSION: Record<MissionPortail['statut'], string> = {
  ajoutee: '○ Demandée',
  en_cours: '● En cours',
  finie: '✔ Terminée',
  annulee: '✖ Annulée',
}

function BesoinForm({ jeton, onFait }: { jeton: string; onFait: () => void }) {
  const [metier, setMetier] = useState('')
  const [localisation, setLocalisation] = useState('')
  const [debut, setDebut] = useState('')
  const [fin, setFin] = useState('')
  const [postes, setPostes] = useState('1')
  const [precisions, setPrecisions] = useState('')
  const [erreur, setErreur] = useState<Error>()
  const [envoye, setEnvoye] = useState(false)

  async function envoyer(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    setEnvoye(false)
    try {
      await exprimerUnBesoin(jeton, {
        metier: metier.trim(),
        localisation: localisation.trim(),
        date_debut: versIso(debut),
        date_fin: versIso(fin),
        nombre_postes: Number(postes),
        precisions: precisions.trim() || null,
      })
      setMetier('')
      setPrecisions('')
      setEnvoye(true)
      onFait()
    } catch (err) {
      setErreur(err as Error)
    }
  }

  return (
    <form onSubmit={envoyer} className="card">
      <h2>Exprimer un besoin</h2>
      {erreur && <ErrorBanner error={erreur} />}
      {envoye && <div className="info">✔ Votre besoin est transmis à l'agence.</div>}
      <div className="grille2">
        <div className="champ">
          <label htmlFor="besoin-metier">Métier</label>
          <input id="besoin-metier" required value={metier} onChange={(e) => setMetier(e.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="besoin-lieu">Lieu</label>
          <input id="besoin-lieu" required value={localisation} onChange={(e) => setLocalisation(e.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="besoin-debut">Début</label>
          <input id="besoin-debut" type="datetime-local" required value={debut} onChange={(e) => setDebut(e.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="besoin-fin">Fin</label>
          <input id="besoin-fin" type="datetime-local" required value={fin} onChange={(e) => setFin(e.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="besoin-postes">Nombre de postes</label>
          <input id="besoin-postes" type="number" min={1} required value={postes} onChange={(e) => setPostes(e.target.value)} />
        </div>
      </div>
      <div className="champ">
        <label htmlFor="besoin-precisions">Précisions (facultatif)</label>
        <textarea id="besoin-precisions" rows={3} maxLength={1000} value={precisions} onChange={(e) => setPrecisions(e.target.value)} />
      </div>
      <button type="submit" className="btn">
        Envoyer à l'agence
      </button>
    </form>
  )
}

function Contestation({ releve, jeton, onFermer, onFait }: { releve: RelevePortail; jeton: string; onFermer: () => void; onFait: () => void }) {
  const [motif, setMotif] = useState('')
  const [erreur, setErreur] = useState<Error>()

  async function contester() {
    setErreur(undefined)
    try {
      await contesterLesHeures(jeton, releve.id_releve, motif.trim())
      onFait()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <Modal titre={`Contester les heures de ${releve.interimaire}`} onFermer={onFermer}>
      {erreur && <ErrorBanner error={erreur} />}
      <div className="champ">
        <label htmlFor="portail-motif">Pourquoi ces heures ne sont pas correctes ?</label>
        <input id="portail-motif" maxLength={200} value={motif} onChange={(e) => setMotif(e.target.value)} />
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
 * Portail d'une entreprise cliente : ses missions, l'expression d'un besoin, la validation des heures.
 * Pas de compte : le lien secret reçu de l'agence (fragment `#acces=`) fait office d'accès.
 */
export function PortailPage() {
  const [jeton] = useState(jetonDuPortail)
  if (!jeton) {
    return (
      <main className="espace-contenu">
        <h1>Portail entreprise</h1>
        <p>Ce lien n'est pas valide. Demandez un nouveau lien à votre agence.</p>
      </main>
    )
  }
  return <PortailConnecte jeton={jeton} />
}

function PortailConnecte({ jeton }: { jeton: string }) {
  const entreprise = useAsync(() => monEntreprise(jeton), [jeton])
  const missions = useAsync(() => missionsDuPortail(jeton), [jeton])
  const releves = useAsync(() => relevesDuPortail(jeton, 'saisi'), [jeton])
  const [aContester, setAContester] = useState<RelevePortail>()
  const [erreur, setErreur] = useState<Error>()

  async function agir(action: () => Promise<unknown>) {
    setErreur(undefined)
    try {
      await action()
      missions.reload()
      releves.reload()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  if (entreprise.error) {
    return (
      <main className="espace-contenu">
        <h1>Portail entreprise</h1>
        <ErrorBanner error={entreprise.error} />
        <p>Demandez un nouveau lien à votre agence.</p>
      </main>
    )
  }

  return (
    <main className="espace-contenu">
      <h1>{entreprise.data ? `Portail — ${entreprise.data.nom}` : 'Portail entreprise'}</h1>
      {entreprise.data && <p className="muted small">Accès valable jusqu'au {formatDate(entreprise.data.acces_expire_le)}.</p>}
      {erreur && <ErrorBanner error={erreur} />}

      <section className="card" aria-labelledby="titre-heures-portail">
        <h2 id="titre-heures-portail">Heures à valider ({releves.data?.length ?? 0})</h2>
        {releves.error && <ErrorBanner error={releves.error} />}
        {releves.data?.length === 0 && <p className="muted">Aucune heure en attente.</p>}
        <ul className="liste-simple">
          {releves.data?.map((r) => (
            <li key={r.id_releve}>
              <b>{r.interimaire}</b> · {r.metier} · {formatPeriode(r.debut, r.fin)} ({heures(r.minutes)} travaillées){' '}
              <button type="button" className="btn petit" onClick={() => agir(() => validerLesHeures(jeton, r.id_releve))}>
                Valider
              </button>{' '}
              <button type="button" className="btn secondaire petit" onClick={() => setAContester(r)}>
                Contester
              </button>
            </li>
          ))}
        </ul>
      </section>

      <BesoinForm jeton={jeton} onFait={missions.reload} />

      <section className="card" aria-labelledby="titre-missions-portail">
        <h2 id="titre-missions-portail">Mes missions</h2>
        {missions.error && <ErrorBanner error={missions.error} />}
        {missions.data?.length === 0 && <p className="muted">Aucune mission pour le moment.</p>}
        <ul className="liste-simple">
          {missions.data?.map((m) => (
            <li key={m.id_mission}>
              <b>{m.metier}</b> · {m.localisation} · {formatPeriode(m.date_debut, m.date_fin)} · {m.nombre_postes} poste
              {m.nombre_postes > 1 ? 's' : ''} · <span className="badge neutre">{ETATS_MISSION[m.statut]}</span>
              {m.interimaires.length > 0 && <div className="small">Intérimaire{m.interimaires.length > 1 ? 's' : ''} : {m.interimaires.join(', ')}</div>}
              {m.precisions && <div className="small muted">{m.precisions}</div>}
              {m.origine === 'entreprise' && m.statut === 'ajoutee' && (
                <button type="button" className="btn secondaire petit" onClick={() => agir(() => annulerUnBesoin(jeton, m.id_mission))}>
                  Annuler ce besoin
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {aContester && (
        <Contestation
          releve={aContester}
          jeton={jeton}
          onFermer={() => setAContester(undefined)}
          onFait={() => {
            setAContester(undefined)
            releves.reload()
          }}
        />
      )}
    </main>
  )
}
