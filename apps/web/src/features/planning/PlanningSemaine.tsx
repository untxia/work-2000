import { useMemo, useState } from 'react'
import { listerCandidats } from '../../api/candidats'
import { listerInterimaires } from '../../api/interimaires'
import type { Calendrier, CreneauCalendrier, IndisponibiliteCalendrier } from '../../api/types'
import { AffectationBadge } from '../../components/AffectationBadge'
import { Avatar } from '../../components/Avatar'
import { ChampRecherche } from '../../components/ChampRecherche'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Lien } from '../../components/Lien'
import { useAsync } from '../../hooks/useAsync'
import { couvreJour, horaireDuJour, joursDeLaSemaine, memeJour, numeroSemaine } from '../../lib/calendrier'
import { couleurTheme } from '../../lib/couleurs'
import { attributsPersonne } from '../apercu/carte'

const jourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'numeric' })
const plage = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
const jourLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const CLE_GROUPES = 'work2000.planning.groupes'

type TypeGroupe = 'interimaire' | 'candidat'

interface Ligne {
  type: TypeGroupe
  id: number
  nom: string
  /** Texte secondaire sous le nom (métier, ville ou disponibilité). */
  detail?: string
}

const GROUPES: { type: TypeGroupe; titre: string; vide: string }[] = [
  { type: 'interimaire', titre: 'Intérimaires', vide: 'Aucun intérimaire.' },
  { type: 'candidat', titre: 'Candidats', vide: 'Aucun candidat.' },
]

function groupesOuverts(): Record<TypeGroupe, boolean> {
  try {
    const brut = localStorage.getItem(CLE_GROUPES)
    if (brut) return { interimaire: true, candidat: true, ...JSON.parse(brut) }
  } catch {
    // stockage indisponible ou illisible : tout est ouvert
  }
  return { interimaire: true, candidat: true }
}

/** Où porte la recherche : partout, ou seulement les intérimaires, les candidats ou les sociétés. */
type CibleRecherche = 'tout' | 'interimaires' | 'candidats' | 'societes'

const CIBLES: { valeur: CibleRecherche; libelle: string; placeholder: string }[] = [
  { valeur: 'tout', libelle: 'Tout', placeholder: 'Nom, prénom, société…' },
  { valeur: 'interimaires', libelle: 'Intérimaires', placeholder: 'Nom ou prénom d\u2019un intérimaire…' },
  { valeur: 'candidats', libelle: 'Candidats', placeholder: 'Nom ou prénom d\u2019un candidat…' },
  { valeur: 'societes', libelle: 'Sociétés', placeholder: 'Nom d\u2019une société (ses intérimaires)…' },
]

const sansAccent = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/**
 * Semaine du planning, en menu déroulant : « Semaine 42 » et la recherche en haut, les jours de la semaine
 * dessous, puis à gauche **toutes les personnes** (intérimaires et candidats de l'agence), groupées dans deux
 * menus qui se replient. Dans chaque jour : les **sociétés** où la personne travaille (couleur, métier, horaire).
 *
 * Dans la case d'un intérimaire, le « + » ouvre le choix d'une mission ouverte ce jour-là pour l'y proposer.
 * La recherche porte, au choix, sur tout (nom de la personne ou d'une société), sur les intérimaires, sur les
 * candidats ou sur les sociétés (les personnes qui y travaillent cette semaine). Les personnes importées de Tempo apparaîtront ici dès que la liaison existera.
 */
export function PlanningSemaine({
  calendrier,
  lundi,
  onAssigner,
}: {
  calendrier: Calendrier
  lundi: Date
  /** Présent si l'utilisateur peut modifier le planning : chaque case d'un intérimaire a alors un « + ». */
  onAssigner?: (interimaire: { id: number; nom: string }, jour: Date) => void
}) {
  const intérimaires = useAsync(() => listerInterimaires({ limit: 100 }), [])
  const candidats = useAsync(() => listerCandidats({ limit: 100 }), [])
  const [recherche, setRecherche] = useState('')
  const [cible, setCible] = useState<CibleRecherche>('tout')
  const [ouverts, setOuverts] = useState(groupesOuverts)

  const jours = joursDeLaSemaine(lundi)
  const aujourdhui = new Date()
  const dimanche = jours[6]
  const requete = sansAccent(recherche.trim())

  // Toutes les personnes : celles de l'agence, plus celles du calendrier qui n'y seraient pas (liste tronquée).
  const lignes: Ligne[] = useMemo(() => {
    const parType = new Map<string, Ligne>()
    for (const i of intérimaires.data ?? []) {
      parType.set(`interimaire:${i.id_interimaire}`, {
        type: 'interimaire',
        id: i.id_interimaire,
        nom: `${i.prenom} ${i.nom}`,
        detail: i.localisation ?? undefined,
      })
    }
    for (const c of calendrier.creneaux) {
      const cle = `interimaire:${c.id_interimaire}`
      if (!parType.has(cle)) parType.set(cle, { type: 'interimaire', id: c.id_interimaire, nom: c.interimaire_nom })
    }
    for (const x of calendrier.indisponibilites) {
      const cle = `interimaire:${x.id_interimaire}`
      if (!parType.has(cle)) parType.set(cle, { type: 'interimaire', id: x.id_interimaire, nom: x.interimaire_nom })
    }
    for (const c of candidats.data ?? []) {
      parType.set(`candidat:${c.id_candidat}`, {
        type: 'candidat',
        id: c.id_candidat,
        nom: `${c.prenom} ${c.nom}`,
        detail: [c.metier, c.statut_disponibilite].filter(Boolean).join(' · ') || undefined,
      })
    }
    return [...parType.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  }, [intérimaires.data, candidats.data, calendrier])

  const creneauxDe = (l: Ligne): CreneauCalendrier[] =>
    l.type === 'interimaire' ? calendrier.creneaux.filter((c) => c.id_interimaire === l.id) : []
  const indisposDe = (l: Ligne): IndisponibiliteCalendrier[] =>
    l.type === 'interimaire' ? calendrier.indisponibilites.filter((x) => x.id_interimaire === l.id) : []

  const nomCorrespond = (l: Ligne) => sansAccent(l.nom).includes(requete)
  const societeCorrespond = (l: Ligne) => creneauxDe(l).some((c) => sansAccent(c.entreprise).includes(requete))
  const visibles = lignes.filter((l) => {
    if (cible === 'interimaires' && l.type !== 'interimaire') return false
    if (cible === 'candidats' && l.type !== 'candidat') return false
    if (!requete) return cible !== 'societes' || l.type === 'interimaire'
    if (cible === 'societes') return societeCorrespond(l)
    return nomCorrespond(l) || (cible === 'tout' && societeCorrespond(l))
  })
  // Un groupe sans rapport avec le choix (les candidats quand on cherche une société) n'est pas affiché.
  const groupesAffiches = GROUPES.filter(
    (g) => cible === 'tout' || (cible === 'candidats' ? g.type === 'candidat' : g.type === 'interimaire'),
  )

  function basculer(type: TypeGroupe) {
    const suivant = { ...ouverts, [type]: !ouverts[type] }
    setOuverts(suivant)
    try {
      localStorage.setItem(CLE_GROUPES, JSON.stringify(suivant))
    } catch {
      // le choix vaut pour cette page seulement
    }
  }

  const erreur = intérimaires.error ?? candidats.error
  const chargement = (intérimaires.loading && !intérimaires.data) || (candidats.loading && !candidats.data)
  const tronque = (intérimaires.data?.length ?? 0) >= 100 || (candidats.data?.length ?? 0) >= 100

  return (
    <section aria-label="Planning de la semaine">
      <div className="barre-semaine">
        <div>
          <h2 className="titre-semaine">Semaine {numeroSemaine(lundi)}</h2>
          <span className="muted">
            du {plage.format(lundi)} au {plage.format(dimanche)} {dimanche.getFullYear()}
          </span>
        </div>
        <div className="recherche-planning">
          <div className="champ">
            <label htmlFor="cible-planning">Chercher dans</label>
            <select id="cible-planning" value={cible} onChange={(e) => setCible(e.target.value as CibleRecherche)}>
              {CIBLES.map((c) => (
                <option key={c.valeur} value={c.valeur}>
                  {c.libelle}
                </option>
              ))}
            </select>
          </div>
          <ChampRecherche
            id="recherche-planning"
            libelle="Rechercher"
            placeholder={CIBLES.find((c) => c.valeur === cible)?.placeholder}
            onChange={setRecherche}
          />
        </div>
      </div>

      {erreur && <ErrorBanner error={erreur} />}
      {chargement && <p className="muted">Chargement des personnes…</p>}
      {tronque && (
        <p className="small muted">
          Les 100 premières personnes de chaque liste sont affichées : affinez avec la recherche pour retrouver les autres.
        </p>
      )}

      <table className="planning planning-semaine grille-colonnes">
        <thead>
          <tr>
            <th>Personnes</th>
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
        {groupesAffiches.map((g) => {
          const membres = visibles.filter((l) => l.type === g.type)
          const total = lignes.filter((l) => l.type === g.type).length
          const ouvert = ouverts[g.type]
          return (
            <tbody key={g.type} className="groupe-personnes">
              <tr className="groupe-entete">
                <th colSpan={8} scope="colgroup">
                  <button type="button" aria-expanded={ouvert} onClick={() => basculer(g.type)}>
                    <span aria-hidden="true" className="chevron">
                      {ouvert ? '▾' : '▸'}
                    </span>
                    {g.titre}
                    <span className="compte">
                      {requete ? `${membres.length} sur ${total}` : total}
                    </span>
                  </button>
                </th>
              </tr>
              {ouvert && membres.length === 0 && (
                <tr>
                  <td colSpan={8} className="muted">
                    {requete ? 'Personne ne correspond à cette recherche.' : g.vide}
                  </td>
                </tr>
              )}
              {ouvert &&
                membres.map((l, ligne) => {
                  const creneaux = creneauxDe(l)
                  const indispos = indisposDe(l)
                  return (
                    <tr key={`${l.type}:${l.id}`} style={{ ['--i' as string]: ligne }}>
                      <td>
                        <div className="personne">
                          <Avatar nom={l.nom} cle={`${l.type}:${l.id}`} />
                          <div>
                            <Lien
                              to={`/${l.type === 'candidat' ? 'candidats' : 'interimaires'}/${l.id}`}
                              {...attributsPersonne(l.type, l.id)}
                            >
                              {l.nom}
                            </Lien>
                            {l.detail && <div className="small muted">{l.detail}</div>}
                          </div>
                        </div>
                      </td>
                      {jours.map((jour, colonne) => {
                        const duJour = creneaux.filter((c) => couvreJour(c.debut, c.fin, jour))
                        const indispoJour = indispos.filter((x) => couvreJour(x.debut, x.fin, jour))
                        const classe = [
                          memeJour(jour, aujourdhui) && 'aujourdhui',
                          (jour.getDay() === 0 || jour.getDay() === 6) && 'weekend',
                        ]
                          .filter(Boolean)
                          .join(' ')
                        return (
                          <td key={jour.toISOString()} className={classe || undefined}>
                            {duJour.length + indispoJour.length > 0 ? (
                              <ul className="cellule-planning" style={{ ['--c' as string]: colonne }}>
                                {duJour.map((c) => (
                                  <li
                                    key={c.id_affectation}
                                    className={`creneau ${c.statut}`}
                                    style={{ ['--couleur' as string]: couleurTheme(c.secteur) }}
                                  >
                                    <span className="societe">{c.entreprise}</span>
                                    <Lien to={`/missions/${c.id_mission}`}>{c.metier}</Lien>
                                    <span className="small muted">{horaireDuJour(c.debut, c.fin, jour)}</span>
                                    <AffectationBadge statut={c.statut} />
                                  </li>
                                ))}
                                {indispoJour.map((x) => (
                                  <li key={`i${x.id_indisponibilite}`} className="creneau indisponible">
                                    <span aria-hidden="true">⛔ </span>Indisponible
                                    {x.motif && <span className="small muted"> · {x.motif}</span>}
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                            {onAssigner && l.type === 'interimaire' && (
                              <button
                                type="button"
                                className="plus-assigner"
                                aria-label={`Assigner ${l.nom} le ${jourLong.format(jour)}`}
                                title="Assigner à une mission"
                                onClick={() => onAssigner({ id: l.id, nom: l.nom }, jour)}
                              >
                                <span aria-hidden="true">+</span>
                              </button>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
            </tbody>
          )
        })}
      </table>
    </section>
  )
}
