import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { modifierEntreprise, obtenirEntreprise } from '../../api/entreprises'
import { listerEnvois } from '../../api/envois'
import { listerMissions } from '../../api/missions'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { couleurTheme, themeDe } from '../../lib/couleurs'
import { formatDate, formatPeriode } from '../../lib/format'
import { LIBELLES_CANAL, LIBELLES_STATUT, LIBELLES_STATUT_MISSION } from '../../lib/libelles'
import { CarteAccesPortail } from './CarteAccesPortail'
import { EntrepriseForm } from './EntrepriseForm'
import { RefusDialog } from './RefusDialog'

/** Fiche d'une entreprise utilisatrice : coordonnées, réception des profils, missions et envois. */
export function EntrepriseDetailPage() {
  const id = Number(useParams().id)
  const entreprise = useAsync(() => obtenirEntreprise(id), [id])
  const missions = useAsync(() => listerMissions(undefined, { limit: 100 }), [id])
  const envois = useAsync(() => listerEnvois(), [id])
  const [edition, setEdition] = useState(false)
  const [refus, setRefus] = useState(false)
  const [erreurAction, setErreurAction] = useState<Error>()

  if (entreprise.error) return <ErrorBanner error={entreprise.error} />
  const e = entreprise.data
  if (!e) return <p className="muted">Chargement…</p>

  const sesMissions = (missions.data ?? []).filter((m) => m.id_entreprise === id)
  const sesEnvois = (envois.data ?? []).filter((x) => x.id_entreprise === id)

  async function reactiver() {
    setErreurAction(undefined)
    try {
      await modifierEntreprise(id, { accepte_profils: true })
      entreprise.reload()
    } catch (err) {
      setErreurAction(err as Error)
    }
  }

  return (
    <>
      <div className="fil">
        <Link to="/entreprises">Entreprises</Link> › {e.nom}
      </div>
      <div className="entete">
        <h1>{e.nom}</h1>
        <div className="actions">
          <button type="button" className="btn secondaire" onClick={() => setEdition(true)}>
            Modifier
          </button>
          {e.accepte_profils ? (
            <button type="button" className="btn secondaire" onClick={() => setRefus(true)}>
              Refuser les profils
            </button>
          ) : (
            <button type="button" className="btn secondaire" onClick={reactiver}>
              Réactiver
            </button>
          )}
        </div>
      </div>
      {erreurAction && <ErrorBanner error={erreurAction} />}

      <section className="card" aria-labelledby="titre-coordonnees">
        <h2 id="titre-coordonnees">Coordonnées</h2>
        <dl className="definitions">
          <div>
            <dt>Secteur</dt>
            <dd>
              <span className="pastille-societe" style={{ background: couleurTheme(e.secteur) }} aria-hidden="true" />{' '}
              {e.secteur ?? '—'} <span className="small muted">· couleur du thème « {themeDe(e.secteur).nom} »</span>
            </dd>
          </div>
          <div><dt>Ville</dt><dd>{e.localisation ?? '—'}</dd></div>
          <div><dt>Adresse</dt><dd>{e.adresse ?? '—'}</dd></div>
          <div><dt>Email de contact</dt><dd>{e.email_contact}</dd></div>
          <div><dt>Canal habituel</dt><dd>{e.canal_prefere ? LIBELLES_CANAL[e.canal_prefere] : '—'}</dd></div>
          <div>
            <dt>Profils</dt>
            <dd>
              {e.accepte_profils ? (
                <span className="badge ok">✔ Reçoit des profils</span>
              ) : (
                <>
                  <span className="badge ko">✖ Refusés</span>
                  {e.motif_refus && <span className="small muted"> Motif : {e.motif_refus}</span>}
                </>
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section className="card" aria-labelledby="titre-missions-e">
        <h2 id="titre-missions-e">Missions ({sesMissions.length})</h2>
        {missions.error && <ErrorBanner error={missions.error} />}
        {sesMissions.length === 0 ? (
          <p className="muted">Aucune mission pour cette entreprise.</p>
        ) : (
          <ul className="liste-simple">
            {sesMissions.map((m) => (
              <li key={m.id_mission}>
                <Link to={`/missions/${m.id_mission}`}>{m.metier}</Link> · {m.localisation} —{' '}
                {formatPeriode(m.date_debut, m.date_fin)} ({LIBELLES_STATUT_MISSION[m.statut]})
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="titre-envois-e">
        <h2 id="titre-envois-e">Profils reçus ({sesEnvois.length})</h2>
        {envois.error && <ErrorBanner error={envois.error} />}
        {sesEnvois.length === 0 ? (
          <p className="muted">Aucun profil envoyé à cette entreprise.</p>
        ) : (
          <ul className="liste-simple">
            {sesEnvois.map((x) => (
              <li key={x.id_envoi}>
                <Link to={`/candidats/${x.id_candidat}`}>{x.candidat_nom}</Link> — {LIBELLES_STATUT[x.statut]} par{' '}
                {LIBELLES_CANAL[x.canal]} le {formatDate(x.date_envoi)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <CarteAccesPortail idEntreprise={id} />

      {edition && (
        <EntrepriseForm
          initial={e}
          onAnnuler={() => setEdition(false)}
          onValider={async (saisie) => {
            await modifierEntreprise(id, saisie)
            setEdition(false)
            entreprise.reload()
          }}
        />
      )}
      {refus && (
        <RefusDialog
          entreprise={e}
          onFermer={() => setRefus(false)}
          onRefuse={() => {
            setRefus(false)
            entreprise.reload()
          }}
        />
      )}
    </>
  )
}
