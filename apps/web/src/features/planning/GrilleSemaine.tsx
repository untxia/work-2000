import type { Calendrier } from '../../api/types'
import { AffectationBadge } from '../../components/AffectationBadge'
import { Lien } from '../../components/Lien'
import { couvreJour, joursDeLaSemaine } from '../../lib/calendrier'
import { attributsPersonne } from '../apercu/carte'
import { personnesDuCalendrier } from './personnes'

const jourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'numeric' })

/** Grille de la semaine : une ligne par intérimaire, un jour par colonne, le détail des créneaux. */
export function GrilleSemaine({ calendrier, lundi }: { calendrier: Calendrier; lundi: Date }) {
  const jours = joursDeLaSemaine(lundi)
  return (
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
        {personnesDuCalendrier(calendrier).map((p) => (
          <tr key={p.id}>
            <td>
              <Lien to={`/interimaires/${p.id}`} {...attributsPersonne('interimaire', p.id)}>
                {p.nom}
              </Lien>
            </td>
            {jours.map((jour) => {
              const creneaux = calendrier.creneaux.filter(
                (c) => c.id_interimaire === p.id && couvreJour(c.debut, c.fin, jour),
              )
              const indispos = calendrier.indisponibilites.filter(
                (x) => x.id_interimaire === p.id && couvreJour(x.debut, x.fin, jour),
              )
              return (
                <td key={jour.toISOString()}>
                  {creneaux.length + indispos.length > 0 ? (
                    <ul className="cellule-planning">
                      {creneaux.map((c) => (
                        <li key={c.id_affectation} className="creneau">
                          <Lien to={`/missions/${c.id_mission}`}>{c.metier}</Lien>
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
  )
}
