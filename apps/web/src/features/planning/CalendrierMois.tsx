import { useState } from 'react'
import type { Calendrier } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { Lien } from '../../components/Lien'
import { ajouterJours, couvreJour, horaireDuJour, joursDuMois, lundiDe, memeJour } from '../../lib/calendrier'
import { couleurPersonne, styleCouleur } from '../../lib/couleurs'
import { LIBELLES_STATUT_AFFECTATION } from '../../lib/libelles'
import { DetailJour } from './DetailJour'

/** Nombre de personnes ou de créneaux écrits dans une case ; les suivants sont résumés (« + 2 autres »). */
const MAX_PAR_CASE = 5

const nomsJours = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

/** Le jour d'abord, en ordre chronologique : les semaines complètes qui couvrent le mois, du lundi au dimanche. */
function semaines(debut: Date): Date[][] {
  const jours = joursDuMois(debut)
  const premier = lundiDe(jours[0])
  const dernier = jours[jours.length - 1]
  const nombre = Math.ceil(((dernier.getTime() - premier.getTime()) / 86_400_000 + 1) / 7)
  return Array.from({ length: nombre }, (_, s) => Array.from({ length: 7 }, (_, j) => ajouterJours(premier, s * 7 + j)))
}


/**
 * Le mois comme un vrai calendrier : sept colonnes, une case par jour, avec dedans qui travaille (et sur
 * quelle mission), les propositions et les indisponibilités. Il prend toute la largeur de la page.
 * Un clic sur un créneau ouvre la mission ; glisser un créneau sur un autre jour déplace la mission entière
 * (au clavier : la page de la mission). Styles : styles/planning.css.
 */
export function CalendrierMois({
  calendrier,
  debut,
  onDeplacer,
}: {
  calendrier: Calendrier
  debut: Date
  /** Présent si l'utilisateur peut modifier le planning : les créneaux se glissent alors d'un jour à l'autre. */
  onDeplacer?: (idMission: number, jours: number, libelle: string) => void
}) {
  const aujourdhui = new Date()
  const mois = debut.getMonth()
  const [ouvert, setOuvert] = useState<Date>()

  return (
    <div className="calendrier-mois">
      {nomsJours.map((nom, i) => (
        <div key={nom} className={i >= 5 ? 'entete-jour weekend' : 'entete-jour'} aria-hidden="true">
          {nom}
        </div>
      ))}
      {semaines(debut).flatMap((semaine, s) =>
        semaine.map((jour) => {
          const dansLeMois = jour.getMonth() === mois
          const creneaux = dansLeMois ? calendrier.creneaux.filter((c) => couvreJour(c.debut, c.fin, jour)) : []
          const indispos = dansLeMois ? calendrier.indisponibilites.filter((x) => couvreJour(x.debut, x.fin, jour)) : []
          const valides = creneaux.filter((c) => c.statut === 'valide')
          const proposes = creneaux.filter((c) => c.statut === 'propose')
          // les validés d'abord, puis les propositions, puis les indisponibilités
          const lignes = [
            ...valides.map((c) => ({ cle: `a${c.id_affectation}`, type: 'valide' as const, c })),
            ...proposes.map((c) => ({ cle: `a${c.id_affectation}`, type: 'propose' as const, c })),
            ...indispos.map((x) => ({ cle: `i${x.id_indisponibilite}`, type: 'indisponible' as const, x })),
          ]
          const classe = [
            'jour-cal',
            !dansLeMois && 'hors-mois',
            (jour.getDay() === 0 || jour.getDay() === 6) && 'weekend',
            memeJour(jour, aujourdhui) && 'aujourdhui',
            valides.length > 0 && 'plein',
          ]
            .filter(Boolean)
            .join(' ')
          const cache = lignes.length - MAX_PAR_CASE
          return (
            <section
              key={jour.toISOString()}
              className={classe}
              style={{ ['--i' as string]: s }}
              onClick={(e) => {
                if (dansLeMois && !(e.target as Element).closest('a')) setOuvert(jour)
              }}
              onDragOver={(e) => {
                if (!onDeplacer || !dansLeMois) return
                e.preventDefault()
                e.currentTarget.classList.add('depot')
              }}
              onDragLeave={(e) => e.currentTarget.classList.remove('depot')}
              onDrop={(e) => {
                e.currentTarget.classList.remove('depot')
                const [id, source, libelle] = e.dataTransfer.getData('text/plain').split('|')
                if (!onDeplacer || !dansLeMois || !id || !source) return
                e.preventDefault()
                const jours = Math.round((jour.getTime() - new Date(source).getTime()) / 86_400_000)
                onDeplacer(Number(id), jours, libelle)
              }}
              aria-label={`${jour.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} : ${valides.length} validé(s), ${proposes.length} proposé(s), ${indispos.length} indisponible(s)`}
            >
              <header>
                {dansLeMois ? (
                  <button type="button" className="numero" onClick={() => setOuvert(jour)} aria-label={`Détail du ${jour.getDate()}`}>
                    {jour.getDate()}
                  </button>
                ) : (
                  <span className="numero">{jour.getDate()}</span>
                )}
                {dansLeMois && lignes.length > 0 && (
                  <span className="comptes" aria-hidden="true">
                    {valides.length > 0 && <span className="c-valide">✔ {valides.length}</span>}
                    {proposes.length > 0 && <span className="c-propose">○ {proposes.length}</span>}
                    {indispos.length > 0 && <span className="c-indispo">⛔ {indispos.length}</span>}
                  </span>
                )}
              </header>
              {lignes.length > 0 && (
                <ul>
                  {lignes.slice(0, MAX_PAR_CASE).map((l) =>
                    l.type === 'indisponible' ? (
                      <li key={l.cle} className="ligne-cal indisponible" title={`${l.x.interimaire_nom} : indisponible${l.x.motif ? ` — ${l.x.motif}` : ''}`}>
                        <Avatar nom={l.x.interimaire_nom} taille={26} cle={`interimaire:${l.x.id_interimaire}`} />
                        <span className="texte">
                          <b>{l.x.interimaire_nom}</b>
                          <span className="muted">⛔ indisponible{l.x.motif ? ` · ${l.x.motif}` : ''}</span>
                        </span>
                      </li>
                    ) : (
                      <li
                        key={l.cle}
                        className={`ligne-cal ${l.type}`}
                        draggable={onDeplacer !== undefined}
                        onDragStart={(e) => {
                          const midi = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate())
                          e.dataTransfer.setData('text/plain', `${l.c.id_mission}|${midi.toISOString()}|${l.c.metier} chez ${l.c.entreprise}`)
                          e.dataTransfer.effectAllowed = 'move'
                        }}
                        style={{ ...styleCouleur(l.c.id_entreprise), ['--personne' as string]: couleurPersonne(`interimaire:${l.c.id_interimaire}`) }}
                      >
                        <Avatar nom={l.c.interimaire_nom} taille={26} cle={`interimaire:${l.c.id_interimaire}`} />
                        <Lien
                          to={`/missions/${l.c.id_mission}`}
                          title={`${l.c.interimaire_nom} · ${l.c.metier} · ${l.c.entreprise} — ${LIBELLES_STATUT_AFFECTATION[l.c.statut]}`}
                        >
                          <span className="texte">
                            <b>{l.c.interimaire_nom}</b>
                            <span className="metier">{l.c.metier}</span>
                            <span className="muted">{l.c.entreprise}</span>
                            <span className="horaire">{horaireDuJour(l.c.debut, l.c.fin, jour)}</span>
                          </span>
                        </Lien>
                        <span className="etat" aria-hidden="true">
                          {l.type === 'valide' ? '✔' : '○'}
                        </span>
                      </li>
                    ),
                  )}
                  {cache > 0 && (
                    <li className="reste">
                      <button type="button" onClick={() => setOuvert(jour)}>
                        + {cache} autre{cache > 1 ? 's' : ''} : voir le détail
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </section>
          )
        }),
      )}
      {ouvert && <DetailJour calendrier={calendrier} jour={ouvert} onFermer={() => setOuvert(undefined)} />}
    </div>
  )
}
