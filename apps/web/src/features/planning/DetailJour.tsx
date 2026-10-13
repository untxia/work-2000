import type { Calendrier } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { Lien } from '../../components/Lien'
import { Modal } from '../../components/Modal'
import { couvreJour, horaireDuJour } from '../../lib/calendrier'
import { couleurEntreprise } from '../../lib/couleurs'
import { LIBELLES_ORIGINE, LIBELLES_STATUT_AFFECTATION } from '../../lib/libelles'
import { attributsPersonne } from '../apercu/carte'

const jourLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/**
 * Le détail complet d'une journée : tout ce qui est validé, proposé ou indisponible, avec les horaires, l'entreprise
 * et la mission. Ouverte depuis une case du calendrier du mois.
 */
export function DetailJour({ calendrier, jour, onFermer }: { calendrier: Calendrier; jour: Date; onFermer: () => void }) {
  const creneaux = calendrier.creneaux.filter((c) => couvreJour(c.debut, c.fin, jour))
  const validees = creneaux.filter((c) => c.statut === 'valide')
  const proposees = creneaux.filter((c) => c.statut === 'propose')
  const indispos = calendrier.indisponibilites.filter((x) => couvreJour(x.debut, x.fin, jour))

  return (
    <Modal titre={jourLong.format(jour).replace(/^./, (c) => c.toUpperCase())} onFermer={onFermer}>
      {creneaux.length + indispos.length === 0 && <p className="muted">Rien de prévu ce jour-là.</p>}

      {[
        { titre: `Validés (${validees.length})`, liste: validees },
        { titre: `Proposés, à valider (${proposees.length})`, liste: proposees },
      ].map(
        ({ titre, liste }) =>
          liste.length > 0 && (
            <section key={titre} className="detail-jour">
              <h3>{titre}</h3>
              <ul>
                {liste.map((c) => (
                  <li key={c.id_affectation} style={{ ['--couleur' as string]: couleurEntreprise(c.id_entreprise) }}>
                    <Avatar nom={c.interimaire_nom} taille={36} cle={`interimaire:${c.id_interimaire}`} />
                    <div>
                      <Lien to={`/interimaires/${c.id_interimaire}`} {...attributsPersonne('interimaire', c.id_interimaire)}>
                        <b>{c.interimaire_nom}</b>
                      </Lien>
                      <div>
                        <Lien to={`/missions/${c.id_mission}`}>{c.metier}</Lien> · {c.localisation}
                      </div>
                      <div className="small muted">
                        <span className="pastille-entreprise" aria-hidden="true" />
                        {c.entreprise} · {horaireDuJour(c.debut, c.fin, jour)} · {LIBELLES_STATUT_AFFECTATION[c.statut]} ·{' '}
                        {LIBELLES_ORIGINE[c.origine]}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}

      {indispos.length > 0 && (
        <section className="detail-jour">
          <h3>Indisponibles ({indispos.length})</h3>
          <ul>
            {indispos.map((x) => (
              <li key={x.id_indisponibilite}>
                <Avatar nom={x.interimaire_nom} taille={36} cle={`interimaire:${x.id_interimaire}`} />
                <div>
                  <Lien to={`/interimaires/${x.id_interimaire}`} {...attributsPersonne('interimaire', x.id_interimaire)}>
                    <b>{x.interimaire_nom}</b>
                  </Lien>
                  <div className="small muted">⛔ {x.motif ?? 'Indisponible'}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="modal-actions">
        <button type="button" className="btn" onClick={onFermer}>
          Fermer
        </button>
      </div>
    </Modal>
  )
}
