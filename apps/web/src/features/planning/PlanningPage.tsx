import { lazy, Suspense, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { lireCalendrier } from '../../api/planning'
import { ErrorBanner } from '../../components/ErrorBanner'
import { telecharger } from '../../lib/csv'
import { planningEnCsv } from '../../lib/exportPlanning'
import { useProfil } from '../../session/Session'
import { useAsync } from '../../hooks/useAsync'
import { ajouterJours, ajouterMois, debutDuMois, lundiDe, versIsoLocal } from '../../lib/calendrier'
import { AssignerDialog } from './AssignerDialog'
import { CalendrierMois } from './CalendrierMois'
import { GrilleMois } from './GrilleMois'
import { LegendePlanning } from './LegendePlanning'
import { LigneNonAssignes } from './LigneNonAssignes'
import { PlanningSemaine } from './PlanningSemaine'
import { useDeplacerMission } from './useDeplacerMission'
import { personnesDuCalendrier } from './personnes'

// La 3D (Three.js) n'est chargée que si on l'affiche : la grille s'ouvre sans ce poids.
const Planning3D = lazy(() => import('./Planning3D').then((m) => ({ default: m.Planning3D })))

type Vue = 'grille' | '3d'
type Periode = 'semaine' | 'mois'
/** Le mois en calendrier (grandes cases) ou par personne (une ligne chacun, un jour par colonne). */
type PresentationMois = 'calendrier' | 'personnes'
const CLE_VUE = 'work2000.planning.vue'
const CLE_PERIODE = 'work2000.planning.periode'
const CLE_MOIS = 'work2000.planning.mois'

/** Valeur demandée dans l'adresse (`?vue=3d`, `?periode=mois`), sinon le dernier choix mémorisé. */
function lire<T extends string>(nom: string, cle: string, valides: readonly T[], defaut: T): T {
  const demande = new URLSearchParams(window.location.search).get(nom)
  if (demande !== null && (valides as readonly string[]).includes(demande)) return demande as T
  try {
    const memorise = localStorage.getItem(cle)
    if (memorise !== null && (valides as readonly string[]).includes(memorise)) return memorise as T
  } catch {
    // stockage indisponible : valeur par défaut
  }
  return defaut
}

function memoriser(cle: string, valeur: string): void {
  try {
    localStorage.setItem(cle, valeur)
  } catch {
    // le choix vaut pour cette page seulement
  }
}

const jourLong = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const moisLong = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })

/** Planning : la semaine ou le mois, en grille ou en 3D, pour voir qui est où et caler les gens. */
export function PlanningPage() {
  const [periode, setPeriode] = useState<Periode>(() => lire('periode', CLE_PERIODE, ['semaine', 'mois'], 'semaine'))
  const [debut, setDebut] = useState(() =>
    lire('periode', CLE_PERIODE, ['semaine', 'mois'], 'semaine') === 'mois' ? debutDuMois(new Date()) : lundiDe(new Date()),
  )
  const [vue, setVue] = useState<Vue>(() => lire('vue', CLE_VUE, ['grille', '3d'], 'grille'))
  const [sans3d, setSans3d] = useState(false)
  const [presentation, setPresentation] = useState<PresentationMois>(() =>
    lire('mois', CLE_MOIS, ['calendrier', 'personnes'], 'calendrier'),
  )
  const navigate = useNavigate()

  const fin = periode === 'mois' ? ajouterMois(debut, 1) : ajouterJours(debut, 7)
  const cle = versIsoLocal(debut)
  const { data, error, loading, reload } = useAsync(() => lireCalendrier(cle, versIsoLocal(fin)), [cle, periode])
  const deplacer = useDeplacerMission(reload)
  const peutModifier = useProfil().role !== 'lecteur'
  const [aAssigner, setAAssigner] = useState<{ interimaire: { id: number; nom: string }; jour: Date }>()
  const personnes = data ? personnesDuCalendrier(data) : []

  function choisirVue(suivante: Vue) {
    setVue(suivante)
    setSans3d(false)
    memoriser(CLE_VUE, suivante)
  }

  function choisirPresentation(suivante: PresentationMois) {
    setPresentation(suivante)
    memoriser(CLE_MOIS, suivante)
  }

  function choisirPeriode(suivante: Periode) {
    if (suivante === periode) return
    setPeriode(suivante)
    // On garde le repère : la semaine courante donne son mois, le mois donne son premier lundi.
    setDebut(suivante === 'mois' ? debutDuMois(debut) : lundiDe(debut))
    memoriser(CLE_PERIODE, suivante)
  }

  const pas = (sens: 1 | -1) => (periode === 'mois' ? ajouterMois(debut, sens) : ajouterJours(debut, 7 * sens))
  const aujourdhui = () => (periode === 'mois' ? debutDuMois(new Date()) : lundiDe(new Date()))
  const nomPeriode = periode === 'mois' ? 'mois' : 'semaine'
  // La semaine en grille liste toutes les personnes de l'agence : elle n'est jamais « vide ».
  const semaineEnGrille = periode === 'semaine' && vue === 'grille'
  const vide = data !== undefined && personnes.length === 0 && !semaineEnGrille
  const en3d = vue === '3d' && !sans3d

  // Aller directement à un mois précédent ou futur : « 2026-09 » → 1er septembre 2026.
  function allerAuMois(valeur: string) {
    const [annee, mois] = valeur.split('-').map(Number)
    if (annee && mois) setDebut(new Date(annee, mois - 1, 1))
  }

  return (
    <>
      <div className="entete">
        <h1>Planning</h1>
        <div className="actions">
          <div className="bascule" role="group" aria-label="Période affichée">
            <button type="button" className="btn secondaire" aria-pressed={periode === 'semaine'} onClick={() => choisirPeriode('semaine')}>
              Semaine
            </button>
            <button type="button" className="btn secondaire" aria-pressed={periode === 'mois'} onClick={() => choisirPeriode('mois')}>
              Mois
            </button>
          </div>
          <div className="bascule" role="group" aria-label="Exporter">
            <button
              type="button"
              className="btn secondaire"
              disabled={!data}
              onClick={() => data && telecharger(`planning-${cle.slice(0, 10)}.csv`, planningEnCsv(data))}
            >
              Exporter (Excel)
            </button>
            <button type="button" className="btn secondaire" onClick={() => window.print()}>
              Imprimer / PDF
            </button>
          </div>
          <div className="bascule" role="group" aria-label="Type d'affichage">
            <button type="button" className="btn secondaire" aria-pressed={vue === 'grille'} onClick={() => choisirVue('grille')}>
              Grille
            </button>
            <button type="button" className="btn secondaire" aria-pressed={vue === '3d'} onClick={() => choisirVue('3d')}>
              3D
            </button>
          </div>
        </div>
      </div>

      {/* repère : sur cet écran le contenu prend toute la largeur (styles/planning.css) */}
      <span className="planning-plein" hidden />
      <div className="filtres">
        <div className="actions" role="group" aria-label={`Changer de ${nomPeriode}`}>
          <button type="button" className="btn secondaire" onClick={() => setDebut(pas(-1))}>
            ‹ {periode === 'mois' ? 'Mois précédent' : 'Semaine précédente'}
          </button>
          <button type="button" className="btn secondaire" onClick={() => setDebut(aujourdhui())}>
            {periode === 'mois' ? 'Ce mois-ci' : 'Cette semaine'}
          </button>
          <button type="button" className="btn secondaire" onClick={() => setDebut(pas(1))}>
            {periode === 'mois' ? 'Mois suivant' : 'Semaine suivante'} ›
          </button>
        </div>
        {periode === 'mois' && vue === 'grille' && (
          <div className="bascule" role="group" aria-label="Présentation du mois">
            <button type="button" className="btn secondaire" aria-pressed={presentation === 'calendrier'} onClick={() => choisirPresentation('calendrier')}>
              Calendrier
            </button>
            <button type="button" className="btn secondaire" aria-pressed={presentation === 'personnes'} onClick={() => choisirPresentation('personnes')}>
              Par personne
            </button>
          </div>
        )}
        {periode === 'mois' && (
          <div className="champ">
            <label htmlFor="aller-au-mois">Aller au mois</label>
            <input
              id="aller-au-mois"
              type="month"
              value={`${debut.getFullYear()}-${String(debut.getMonth() + 1).padStart(2, '0')}`}
              onChange={(e) => allerAuMois(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* la semaine en grille a sa propre barre « Semaine N » */}
      {!semaineEnGrille && (
        <p className="muted">
          {periode === 'mois' ? `Mois de ${moisLong.format(debut)}` : `Semaine du ${jourLong.format(debut)}`}. Les créneaux
          « proposés » n'occupent pas le planning tant qu'ils ne sont pas validés.
          {data && personnes.length > 0 && (
            <>
              {' '}
              {personnes.length} personne{personnes.length > 1 ? 's' : ''} sur la période.
            </>
          )}
        </p>
      )}

      {data && <LigneNonAssignes calendrier={data} />}
      {data && (personnes.length > 0 || semaineEnGrille) && <LegendePlanning calendrier={data} />}

      {error && <ErrorBanner error={error} />}
      {loading && !data && <p className="muted">Chargement…</p>}
      {vide && <div className="card vide">Aucun créneau ni indisponibilité sur cette période.</div>}

      {vue === '3d' && sans3d && (
        <div className="alerte" role="alert">
          <span aria-hidden="true">⚠</span>
          La vue 3D n'est pas disponible sur cet appareil ou ce navigateur : la grille est affichée à la place.
        </div>
      )}
      {en3d && data && personnes.length > 0 && (
        <Suspense fallback={<p className="muted">Chargement de la vue 3D…</p>}>
          <Planning3D
            calendrier={data}
            debut={debut}
            onOuvrirMission={(id) => navigate(`/missions/${id}`)}
            onIndisponible={() => setSans3d(true)}
          />
        </Suspense>
      )}
      {!en3d && data && (periode === 'semaine' || personnes.length > 0) &&
        (periode === 'semaine' ? (
          <PlanningSemaine
            calendrier={data}
            lundi={debut}
            onAssigner={peutModifier ? (interimaire, jour) => setAAssigner({ interimaire, jour }) : undefined}
          />
        ) : presentation === 'calendrier' ? (
          <CalendrierMois calendrier={data} debut={debut} onDeplacer={peutModifier ? deplacer : undefined} />
        ) : (
          <GrilleMois calendrier={data} debut={debut} />
        ))}
      {aAssigner && data && (
        <AssignerDialog
          interimaire={aAssigner.interimaire}
          jour={aAssigner.jour}
          dejaSurMissions={new Set(data.creneaux.filter((c) => c.id_interimaire === aAssigner.interimaire.id).map((c) => c.id_mission))}
          onFermer={() => setAAssigner(undefined)}
          onFait={() => {
            setAAssigner(undefined)
            reload()
          }}
        />
      )}
    </>
  )
}
