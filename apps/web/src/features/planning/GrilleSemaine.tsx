import type { Calendrier } from '../../api/types'
import { AffectationBadge } from '../../components/AffectationBadge'
import { Avatar } from '../../components/Avatar'
import { Lien } from '../../components/Lien'
import { couvreJour, joursDeLaSemaine, memeJour } from '../../lib/calendrier'
import { styleCouleur } from '../../lib/couleurs'
import { attributsPersonne } from '../apercu/carte'
import { personnesDuCalendrier } from './personnes'

const jourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'numeric' })

/**
 * Grille de la semaine : une ligne par intérimaire, un jour par colonne, le détail des créneaux.
 * Les créneaux ont du volume (couleur par état, relief, apparition en cascade) ; la colonne du jour est mise en
 * avant. Les styles sont dans styles/planning.css.
 */
export function GrilleSemaine({ calendrier, lundi }: { calendrier: Calendrier; lundi: Date }) {
  const jours = joursDeLaSemaine(lundi)
  const aujourdhui = new Date()
  const personnes = personnesDuCalendrier(calendrier)
  return (
    <table className="planning">
      <thead>
        <tr>
          <th>Intérimaire</th>
          {jours.map((j) => (
            <th
              key={j.toISOString()}
              className={`${memeJour(j, aujourdhui) ? 'aujourdhui ' : ''}${j.getDay() === 0 || j.getDay() === 6 ? 'weekend' : ''}`}
            >
              {jourCourt.format(j)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {personnes.map((p, ligne) => (
          <tr key={p.id} style={{ ['--i' as string]: ligne }}>
            <td>
              <div className="personne">
                <Avatar nom={p.nom} cle={`interimaire:${p.id}`} />
                <Lien to={`/interimaires/${p.id}`} {...attributsPersonne('interimaire', p.id)}>
                  {p.nom}
                </Lien>
              </div>
            </td>
            {jours.map((jour, colonne) => {
              const creneaux = calendrier.creneaux.filter(
                (c) => c.id_interimaire === p.id && couvreJour(c.debut, c.fin, jour),
              )
              const indispos = calendrier.indisponibilites.filter(
                (x) => x.id_interimaire === p.id && couvreJour(x.debut, x.fin, jour),
              )
              const classe = [memeJour(jour, aujourdhui) && 'aujourdhui', (jour.getDay() === 0 || jour.getDay() === 6) && 'weekend']
                .filter(Boolean)
                .join(' ')
              return (
                <td key={jour.toISOString()} className={classe || undefined}>
                  {creneaux.length + indispos.length > 0 ? (
                    <ul className="cellule-planning" style={{ ['--c' as string]: colonne }}>
                      {creneaux.map((c) => (
                        <li key={c.id_affectation} className={`creneau ${c.statut}`} style={styleCouleur(c.id_entreprise)}>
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
