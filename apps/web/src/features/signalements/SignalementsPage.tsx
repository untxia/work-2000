import { listerSignalements, nombreDeSignalements } from '../../api/signalements'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Lien } from '../../components/Lien'
import { useAsync } from '../../hooks/useAsync'
import { formatDate, formatPeriode } from '../../lib/format'
import { LIBELLES_DOCUMENT } from '../../lib/libelles'

/**
 * Signalements : ce que les intérimaires ont fait dans leur espace personnel et que l'agence doit traiter.
 * Trois files (pièces à vérifier, empêchements, absences sur des missions validées) ; rien n'est modifié
 * automatiquement : chaque ligne mène à l'écran où l'on décide (contrôle de la pièce, mission, fiche).
 */
export function SignalementsPage() {
  const { data, error, loading } = useAsync(listerSignalements, [])

  return (
    <>
      <div className="entete">
        <h1>Signalements</h1>
      </div>
      <p className="muted">
        Ce que les intérimaires ont déposé ou déclaré dans leur espace. Rien n'est annulé ni validé tout seul : c'est à vous
        de décider.
      </p>
      {error && <ErrorBanner error={error} />}
      {loading && !data && <p className="muted">Chargement…</p>}
      {data && nombreDeSignalements(data) === 0 && <div className="card vide">✔ Rien à traiter : tout est à jour.</div>}

      {data && data.pieces_a_verifier.length > 0 && (
        <section className="card" aria-labelledby="titre-pieces-a-verifier">
          <h2 id="titre-pieces-a-verifier">
            Pièces à vérifier <span className="compteur">{data.pieces_a_verifier.length}</span>
          </h2>
          <ul className="liste-tableau">
            {data.pieces_a_verifier.map((p) => (
              <li key={p.id_document}>
                <span>
                  <Lien to={`/interimaires/${p.id_interimaire}`}>{p.interimaire_nom}</Lien> · {LIBELLES_DOCUMENT[p.type_document]}
                  <span className="muted small"> · déposée le {formatDate(p.date_reception)}</span>
                </span>
                <Lien to={`/interimaires/${p.id_interimaire}`}>Vérifier ›</Lien>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && data.empechements.length > 0 && (
        <section className="card" aria-labelledby="titre-empechements">
          <h2 id="titre-empechements">
            Ne peuvent pas venir <span className="compteur">{data.empechements.length}</span>
          </h2>
          <p className="muted small">Mission déjà validée : la personne dit qu'elle ne peut pas venir.</p>
          <ul className="liste-tableau">
            {data.empechements.map((e) => (
              <li key={e.id_affectation}>
                <span>
                  <Lien to={`/interimaires/${e.id_interimaire}`}>{e.interimaire_nom}</Lien> · {e.metier} chez {e.entreprise}
                  <span className="muted small">
                    {' '}
                    · {formatPeriode(e.debut, e.fin)}
                    {e.motif ? ` · ${e.motif}` : ''}
                  </span>
                </span>
                <Lien to={`/missions/${e.id_mission}`}>Voir la mission ›</Lien>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && data.absences_a_traiter.length > 0 && (
        <section className="card" aria-labelledby="titre-absences">
          <h2 id="titre-absences">
            Absences sur des missions validées <span className="compteur">{data.absences_a_traiter.length}</span>
          </h2>
          <ul className="liste-tableau">
            {data.absences_a_traiter.map((x) => (
              <li key={x.id_indisponibilite}>
                <span>
                  <Lien to={`/interimaires/${x.id_interimaire}`}>{x.interimaire_nom}</Lien> · absent·e{' '}
                  {formatPeriode(x.debut, x.fin)}
                  {x.motif ? ` (${x.motif})` : ''}
                  <span className="muted small">
                    {' '}
                    · touche :{' '}
                    {x.missions.map((e) => `${e.metier} chez ${e.entreprise}`).join(' ; ')}
                  </span>
                </span>
                <Lien to={`/missions/${x.missions[0].id_mission}`}>Voir la mission ›</Lien>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
