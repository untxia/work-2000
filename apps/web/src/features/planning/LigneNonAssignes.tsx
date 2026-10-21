import { useState } from 'react'
import { listerInterimaires } from '../../api/interimaires'
import { listerMissions } from '../../api/missions'
import type { Calendrier } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { Lien } from '../../components/Lien'
import { useAsync } from '../../hooks/useAsync'
import { couleurEntreprise } from '../../lib/couleurs'
import { attributsPersonne } from '../apercu/carte'
import { calculerNonAssignes } from './nonAssignes'

/** Nombre de pastilles montrées avant « voir tout » : la ligne reste courte sur une grande agence. */
const VISIBLES = 12

/**
 * Ligne au-dessus du planning : ce qui n'est pas assigné sur la période affichée, c'est-à-dire les intérimaires
 * sans mission et les sociétés dont une mission n'a encore aucun intérimaire validé. Un clic ouvre la fiche ou la
 * mission, pour proposer quelqu'un. Règles de calcul : nonAssignes.ts.
 */
export function LigneNonAssignes({ calendrier }: { calendrier: Calendrier }) {
  const interimaires = useAsync(() => listerInterimaires({ limit: 100 }), [])
  const missions = useAsync(() => listerMissions(undefined, { limit: 100 }), [])
  const [toutVoir, setToutVoir] = useState({ interimaires: false, societes: false })

  if (!interimaires.data || !missions.data) return null // chargement ou échec : le planning reste utilisable
  const { interimaires: libres, societes } = calculerNonAssignes(calendrier, interimaires.data, missions.data)

  const montrer = <T,>(liste: T[], tout: boolean) => (tout ? liste : liste.slice(0, VISIBLES))
  const voirTout = (cle: 'interimaires' | 'societes', total: number) =>
    total > VISIBLES && (
      <button type="button" className="lien-bouton" aria-expanded={toutVoir[cle]} onClick={() => setToutVoir({ ...toutVoir, [cle]: !toutVoir[cle] })}>
        {toutVoir[cle] ? 'Réduire' : `Voir tout (${total})`}
      </button>
    )

  return (
    <section className="non-assignes" aria-label="Non assignés">
      <div className="non-assignes-rang">
        <span className="non-assignes-titre">
          <span aria-hidden="true">○</span> Intérimaires sans mission <b>{libres.length}</b>
        </span>
        {libres.length === 0 ? (
          <span className="muted">✔ Tous les intérimaires ont une mission validée.</span>
        ) : (
          <ul className="pastilles">
            {montrer(libres, toutVoir.interimaires).map((i) => (
              <li key={i.id} className="pastille-na">
                <Avatar nom={i.nom} taille={22} cle={`interimaire:${i.id}`} />
                <Lien to={`/interimaires/${i.id}`} {...attributsPersonne('interimaire', i.id)}>
                  {i.nom}
                </Lien>
                {i.propose && <span className="small muted" title="Une proposition est en attente de validation"> ○ proposé</span>}
                {i.indisponible && <span className="small muted" title="Indisponible sur une partie de la période"> ⛔</span>}
              </li>
            ))}
            {voirTout('interimaires', libres.length)}
          </ul>
        )}
      </div>

      <div className="non-assignes-rang">
        <span className="non-assignes-titre">
          <span aria-hidden="true">○</span> Sociétés sans intérimaire <b>{societes.length}</b>
        </span>
        {societes.length === 0 ? (
          <span className="muted">✔ Toutes les missions ouvertes ont au moins un intérimaire validé.</span>
        ) : (
          <ul className="pastilles">
            {montrer(societes, toutVoir.societes).map((s) => (
              <li key={s.idEntreprise} className="pastille-na" style={{ ['--couleur' as string]: couleurEntreprise(s.idEntreprise) }}>
                <i className="pastille-societe" style={{ background: couleurEntreprise(s.idEntreprise) }} aria-hidden="true" />
                <Lien to={`/missions/${s.missions[0].idMission}`}>{s.nom}</Lien>
                <span className="small muted">
                  {' '}
                  · {s.missions.length === 1 ? s.missions[0].metier : `${s.missions.length} missions`}
                  {s.missions.some((m) => m.propose) && ' · ○ proposé'}
                </span>
              </li>
            ))}
            {voirTout('societes', societes.length)}
          </ul>
        )}
      </div>
    </section>
  )
}
