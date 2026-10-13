import type { Calendrier, CreneauCalendrier } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { Lien } from '../../components/Lien'
import { couvreJour, joursDuMois, memeJour } from '../../lib/calendrier'
import { styleCouleur } from '../../lib/couleurs'
import { attributsPersonne } from '../apercu/carte'
import { LIBELLES_STATUT_AFFECTATION } from '../../lib/libelles'
import { personnesDuCalendrier } from './personnes'

const lettreJour = new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' })

function symbole(c: CreneauCalendrier): string {
  return c.statut === 'valide' ? '✔' : '○'
}

/**
 * Le mois d'un coup d'œil : une ligne par intérimaire, un jour par colonne. Chaque case dit qui est pris
 * (✔ validé, ○ proposé) ou indisponible (⛔) ; la dernière ligne compte les personnes validées par jour,
 * pour voir où il manque du monde. Le détail d'un créneau est dans l'infobulle et sur la fiche mission.
 */
export function GrilleMois({ calendrier, debut }: { calendrier: Calendrier; debut: Date }) {
  const jours = joursDuMois(debut)
  const aujourdhui = new Date()
  const personnes = personnesDuCalendrier(calendrier)
  const validesParJour = jours.map(
    (jour) =>
      new Set(
        calendrier.creneaux
          .filter((c) => c.statut === 'valide' && couvreJour(c.debut, c.fin, jour))
          .map((c) => c.id_interimaire),
      ).size,
  )

  return (
    <div className="defilement-x">
      <table className="planning-mois defilante">
        <thead>
          <tr>
            <th className="colonne-nom">Intérimaire</th>
            {jours.map((j) => {
              const weekend = j.getDay() === 0 || j.getDay() === 6
              return (
                <th
                  key={j.toISOString()}
                  className={`jour-mois${weekend ? ' weekend' : ''}${memeJour(j, aujourdhui) ? ' aujourdhui' : ''}`}
                  title={j.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                >
                  <span className="small muted">{lettreJour.format(j)}</span>
                  <br />
                  {j.getDate()}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {personnes.map((p, ligne) => (
            <tr key={p.id} style={{ ['--i' as string]: ligne }}>
              <th scope="row" className="colonne-nom">
                <span className="personne">
                  <Avatar nom={p.nom} taille={28} cle={`interimaire:${p.id}`} />
                  <Lien to={`/interimaires/${p.id}`} {...attributsPersonne('interimaire', p.id)}>
                    {p.nom}
                  </Lien>
                </span>
              </th>
              {jours.map((jour) => {
                const creneaux = calendrier.creneaux.filter(
                  (c) => c.id_interimaire === p.id && couvreJour(c.debut, c.fin, jour),
                )
                const indispo = calendrier.indisponibilites.find(
                  (x) => x.id_interimaire === p.id && couvreJour(x.debut, x.fin, jour),
                )
                const weekend = jour.getDay() === 0 || jour.getDay() === 6
                const classe = [
                  'case-mois',
                  weekend && 'weekend',
                  memeJour(jour, aujourdhui) && 'aujourdhui',
                  creneaux.some((c) => c.statut === 'valide') ? 'valide' : creneaux.length > 0 ? 'propose' : '',
                  indispo && creneaux.length === 0 ? 'indisponible' : '',
                ]
                  .filter(Boolean)
                  .join(' ')
                return (
                  <td
                    key={jour.toISOString()}
                    className={classe}
                    style={creneaux.length > 0 ? styleCouleur((creneaux.find((c) => c.statut === 'valide') ?? creneaux[0]).id_entreprise) : undefined}
                  >
                    {creneaux.map((c) => (
                      <Lien
                        key={c.id_affectation}
                        to={`/missions/${c.id_mission}`}
                        title={`${c.metier} · ${c.entreprise} — ${LIBELLES_STATUT_AFFECTATION[c.statut]}`}
                        aria-label={`${c.metier}, ${c.entreprise} : ${LIBELLES_STATUT_AFFECTATION[c.statut]}`}
                      >
                        {symbole(c)}
                      </Lien>
                    ))}
                    {indispo && creneaux.length === 0 && (
                      <span title={`Indisponible${indispo.motif ? ` — ${indispo.motif}` : ''}`} aria-label="Indisponible">
                        ⛔
                      </span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="colonne-nom">
              Personnes validées
            </th>
            {validesParJour.map((n, i) => (
              <td key={jours[i].toISOString()} className="total-jour">
                {n > 0 ? (
                  <>
                    <span className="barre-total" style={{ height: `${Math.min(n * 8, 40)}px` }} aria-hidden="true" />
                    <span>{n}</span>
                  </>
                ) : (
                  <span className="muted">·</span>
                )}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      <p className="small muted">
        <span aria-hidden="true">✔</span> validé · <span aria-hidden="true">○</span> proposé ·{' '}
        <span aria-hidden="true">⛔</span> indisponible. Cliquez un symbole pour ouvrir la mission.
      </p>
    </div>
  )
}
