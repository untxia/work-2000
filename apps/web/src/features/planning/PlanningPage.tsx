import { useState } from 'react'
import { Link } from 'react-router-dom'
import { lireCalendrier } from '../../api/planning'
import type { Calendrier } from '../../api/types'
import { AffectationBadge } from '../../components/AffectationBadge'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { ajouterJours, couvreJour, joursDeLaSemaine, lundiDe, versIsoLocal } from '../../lib/calendrier'

const jourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'numeric' })
const jourLong = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

interface Personne {
  id: number
  nom: string
}

/** Personnes qui ont au moins un créneau ou une indisponibilité sur la semaine, par ordre alphabétique. */
function personnesDeLaSemaine(calendrier: Calendrier): Personne[] {
  const parId = new Map<number, string>()
  for (const c of calendrier.creneaux) parId.set(c.id_interimaire, c.interimaire_nom)
  for (const x of calendrier.indisponibilites) parId.set(x.id_interimaire, x.interimaire_nom)
  return [...parId].map(([id, nom]) => ({ id, nom })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}

/** Calendrier de la semaine : qui est où, jour par jour, et qui n'est pas disponible. */
export function PlanningPage() {
  const [lundi, setLundi] = useState(() => lundiDe(new Date()))
  const debut = versIsoLocal(lundi)
  const { data, error, loading } = useAsync(
    () => lireCalendrier(debut, versIsoLocal(ajouterJours(lundi, 7))),
    [debut],
  )
  const jours = joursDeLaSemaine(lundi)
  const personnes = data ? personnesDeLaSemaine(data) : []

  return (
    <>
      <div className="entete">
        <h1>Planning</h1>
        <div className="actions" role="group" aria-label="Changer de semaine">
          <button type="button" className="btn secondaire" onClick={() => setLundi(ajouterJours(lundi, -7))}>
            ‹ Semaine précédente
          </button>
          <button type="button" className="btn secondaire" onClick={() => setLundi(lundiDe(new Date()))}>
            Cette semaine
          </button>
          <button type="button" className="btn secondaire" onClick={() => setLundi(ajouterJours(lundi, 7))}>
            Semaine suivante ›
          </button>
        </div>
      </div>
      <p className="muted">
        Semaine du {jourLong.format(lundi)}. Les créneaux « proposés » n'occupent pas le planning tant qu'ils ne sont
        pas validés.
      </p>

      {error && <ErrorBanner error={error} />}
      {loading && !data && <p className="muted">Chargement…</p>}
      {data && personnes.length === 0 && <div className="card vide">Aucun créneau ni indisponibilité cette semaine.</div>}

      {data && personnes.length > 0 && (
        <table className="planning">
          <thead>
            <tr>
              <th>Intérimaire</th>
              {jours.map((j) => (
                <th key={j.toISOString()}>{jourCourt.format(j)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {personnes.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link to={`/interimaires/${p.id}`}>{p.nom}</Link>
                </td>
                {jours.map((jour) => {
                  const creneaux = data.creneaux.filter(
                    (c) => c.id_interimaire === p.id && couvreJour(c.debut, c.fin, jour),
                  )
                  const indispos = data.indisponibilites.filter(
                    (x) => x.id_interimaire === p.id && couvreJour(x.debut, x.fin, jour),
                  )
                  return (
                    <td key={jour.toISOString()}>
                      {creneaux.length + indispos.length > 0 ? (
                        <ul className="cellule-planning">
                          {creneaux.map((c) => (
                            <li key={c.id_affectation} className="creneau">
                              <Link to={`/missions/${c.id_mission}`}>{c.metier}</Link>
                              <span className="small muted"> · {c.entreprise}</span>
                              <AffectationBadge statut={c.statut} />
                            </li>
                          ))}
                          {indispos.map((x) => (
                            <li key={`i${x.id_indisponibilite}`} className="creneau indisponible">
                              <span aria-hidden="true">⛔ </span>Indisponible
                              {x.motif && <span className="small muted"> · {x.motif}</span>}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
