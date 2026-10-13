import { lazy, Suspense, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lien } from '../../components/Lien'
import { lireCalendrier } from '../../api/planning'
import type { Calendrier } from '../../api/types'
import { AffectationBadge } from '../../components/AffectationBadge'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { ajouterJours, couvreJour, joursDeLaSemaine, lundiDe, versIsoLocal } from '../../lib/calendrier'

// La 3D (Three.js) n'est chargée que si on l'affiche : la grille s'ouvre sans ce poids.
const Planning3D = lazy(() => import('./Planning3D').then((m) => ({ default: m.Planning3D })))

type Vue = 'grille' | '3d'
const CLE_VUE = 'work2000.planning.vue'

/** `?vue=3d` ou `?vue=grille` dans l'adresse impose la vue ; sinon le dernier choix est repris. */
function lireVue(): Vue {
  const demande = new URLSearchParams(window.location.search).get('vue')
  if (demande === '3d' || demande === 'grille') return demande
  try {
    return localStorage.getItem(CLE_VUE) === '3d' ? '3d' : 'grille'
  } catch {
    return 'grille'
  }
}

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
  const [vue, setVue] = useState<Vue>(lireVue)
  const [sans3d, setSans3d] = useState(false)
  const navigate = useNavigate()

  function choisirVue(suivante: Vue) {
    setVue(suivante)
    setSans3d(false)
    try {
      localStorage.setItem(CLE_VUE, suivante)
    } catch {
      // stockage indisponible : le choix vaut pour cette page seulement
    }
  }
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
        <div className="actions">
          <div className="bascule" role="group" aria-label="Type d'affichage">
            <button type="button" className="btn secondaire" aria-pressed={vue === 'grille'} onClick={() => choisirVue('grille')}>
              Grille
            </button>
            <button type="button" className="btn secondaire" aria-pressed={vue === '3d'} onClick={() => choisirVue('3d')}>
              3D
            </button>
          </div>
        </div>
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

      {vue === '3d' && sans3d && (
        <div className="alerte" role="alert">
          <span aria-hidden="true">⚠</span>
          La vue 3D n'est pas disponible sur cet appareil ou ce navigateur : la grille est affichée à la place.
        </div>
      )}
      {vue === '3d' && !sans3d && data && personnes.length > 0 && (
        <Suspense fallback={<p className="muted">Chargement de la vue 3D…</p>}>
          <Planning3D
            calendrier={data}
            lundi={lundi}
            onOuvrirMission={(id) => navigate(`/missions/${id}`)}
            onIndisponible={() => setSans3d(true)}
          />
        </Suspense>
      )}

      {data && personnes.length > 0 && (vue === 'grille' || sans3d) && (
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
                  <Lien to={`/interimaires/${p.id}`}>{p.nom}</Lien>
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
      )}
    </>
  )
}
