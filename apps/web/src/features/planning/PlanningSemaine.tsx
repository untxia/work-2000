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
import { couleurEntreprise } from '../../lib/couleurs'
import { attributsPersonne } from '../apercu/carte'

const jourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'numeric' })
const plage = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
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

const sansAccent = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/**
 * Semaine du planning, en menu déroulant : « Semaine 42 » et la recherche en haut, les jours de la semaine
 * dessous, puis à gauche **toutes les personnes** (intérimaires et candidats de l'agence), groupées dans deux
 * menus qui se replient. Dans chaque jour : les **sociétés** où la personne travaille (couleur, métier, horaire).
 *
 * La recherche porte sur le nom de la personne ou sur le nom d'une société (les personnes qui y travaillent
 * cette semaine). Les personnes importées de Tempo apparaîtront ici dès que la liaison existera.
 */
export function PlanningSemaine({ calendrier, lundi }: { calendrier: Calendrier; lundi: Date }) {
  const intérimaires = useAsync(() => listerInterimaires({ limit: 100 }), [])
  const candidats = useAsync(() => listerCandidats({ limit: 100 }), [])
  const [recherche, setRecherche] = useState('')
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

  const visibles = lignes.filter((l) => {
    if (!requete) return true
    if (sansAccent(l.nom).includes(requete)) return true
    return creneauxDe(l).some((c) => sansAccent(c.entreprise).includes(requete))
  })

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
        <ChampRecherche
          id="recherche-planning"
          libelle="Rechercher une personne ou une société"
          placeholder="Nom, prénom, société…"
          onChange={setRecherche}
        />
      </div>

      {erreur && <ErrorBanner error={erreur} />}
      {chargement && <p className="muted">Chargement des personnes…</p>}
      {tronque && (
        <p className="small muted">
          Les 100 premières personnes de chaque liste sont affichées : affinez avec la recherche pour retrouver les autres.
        </p>
      )}

      <table className="planning planning-semaine">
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
        {GROUPES.map((g) => {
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
                                    style={{ ['--couleur' as string]: couleurEntreprise(c.id_entreprise) }}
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
