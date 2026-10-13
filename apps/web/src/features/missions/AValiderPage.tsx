import { Lien } from '../../components/Lien'
import { listerAffectations } from '../../api/missions'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatPeriode } from '../../lib/format'
import { LIBELLES_ORIGINE } from '../../lib/libelles'
import { useActionsAffectation } from './useActionsAffectation'
import { attributsPersonne } from '../apercu/carte'

/**
 * File des propositions à valider : l'agent IA ou un recruteur propose, un humain décide d'un clic.
 * Les points d'attention sur le dossier sont affichés mais ne bloquent pas la validation.
 */
export function AValiderPage() {
  const { data: propositions, error, loading, reload } = useAsync(() => listerAffectations('propose'), [])
  const actions = useActionsAffectation(reload)

  return (
    <>
      <div className="entete">
        <h1>À valider</h1>
      </div>
      <p className="muted">
        Propositions de planning en attente. Rien n'est réservé tant que vous n'avez pas validé.
      </p>

      {error && <ErrorBanner error={error} />}
      {actions.erreur && <ErrorBanner error={actions.erreur} />}
      {actions.message && <div className="info">{actions.message}</div>}
      {loading && !propositions && <p className="muted">Chargement…</p>}
      {propositions?.length === 0 && <div className="card vide">Aucune proposition en attente.</div>}

      {propositions?.map((a) => (
        <article key={a.id_affectation} className="candidat">
          <div className="candidat-entete">
            <div className="identite">
              <b>
                <Lien to={`/interimaires/${a.id_interimaire}`} {...attributsPersonne('interimaire', a.id_interimaire)}>
                  {a.interimaire_nom}
                </Lien>
              </b>
              <span className="small muted">
                <Lien to={`/missions/${a.id_mission}`}>{a.mission_metier}</Lien> · {a.entreprise_nom}
                <br />
                {formatPeriode(a.debut, a.fin)} · proposé par {LIBELLES_ORIGINE[a.origine]}
              </span>
            </div>
            <button type="button" className="btn petit" onClick={() => actions.valider(a)}>
              Valider
            </button>
            <button type="button" className="btn secondaire petit" onClick={() => actions.annuler(a)}>
              Refuser
            </button>
          </div>
          {a.motif && (
            <div className="candidat-detail">
              <b className="small">Pourquoi cette proposition</b>
              <p className="small muted" style={{ margin: '4px 0 0' }}>
                {a.motif}
              </p>
            </div>
          )}
          {a.alertes.length > 0 && (
            <div className="candidat-detail">
              <b className="small">À régulariser</b>
              <ul className="verifs">
                {a.alertes.map((texte) => (
                  <li key={texte} className="ko">
                    <span aria-hidden="true">⚠</span> {texte}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      ))}
    </>
  )
}
