import { useRef, useState } from 'react'
import { declarerIndisponibilite } from '../../api/planning'
import { creerMission, listerMissions, proposerAffectation, validerAffectation } from '../../api/missions'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useNotifications } from '../../components/Notifications'
import { useAsync } from '../../hooks/useAsync'
import { couvreJour, versIsoLocal } from '../../lib/calendrier'
import { MissionForm } from '../missions/MissionForm'
import { BlocCreneau, type DonneesCreneau } from './BlocCreneau'
import { bornesAbsence, bornesDuCreneau, dureeMinutes, LETTRES_JOURS, semaineDe } from './creneaux'
import { OngletAbsence, type DonneesAbsence } from './OngletAbsence'

const jourComplet = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const jourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const majuscule = (s: string) => s.replace(/^./, (c) => c.toUpperCase())

type Onglet = 'creneau' | 'absence'

interface Props {
  interimaire: { id: number; nom: string }
  jour: Date
  onFermer: () => void
  /** Appelé dès que le planning a changé (créneaux proposés, absence déclarée) : l'écran le recharge. */
  onChange: () => void
}

const jourDeChamp = (jour: Date) => versIsoLocal(jour).slice(0, 10)
const dateDeChamp = (valeur: string) => {
  const [a, m, j] = valeur.split('-').map(Number)
  return new Date(a, m - 1, j)
}

/**
 * Formulaire du « + » d'une case du planning : deux onglets, **Créneau** (un ou plusieurs créneaux de travail,
 * avec horaires, pause, poste et notes, éventuellement répétés sur les jours de la semaine) et **Absence**.
 *
 * Un créneau est d'abord **proposé** : la personne apparaît « proposée » et un humain la valide dans « À valider »,
 * sauf si on coche « Valider tout de suite ». Les contrôles (indisponibilité, chevauchement, dates de la mission)
 * sont ceux de l'API et s'affichent tels quels, créneau par créneau.
 */
export function CreneauDialog({ interimaire, jour, onFermer, onChange }: Props) {
  const missions = useAsync(() => listerMissions(undefined, { limit: 100 }), [])
  const { informer } = useNotifications()
  const [onglet, setOnglet] = useState<Onglet>('creneau')
  const prochaineCle = useRef(1)
  const [blocs, setBlocs] = useState<DonneesCreneau[]>([{ cle: 0, idMission: '', debut: '08:00', fin: '17:00', pause: '', note: '' }])
  const [repetes, setRepetes] = useState<ReadonlySet<number>>(new Set())
  const [validerDirect, setValiderDirect] = useState(false)
  const [absence, setAbsence] = useState<DonneesAbsence>({
    du: jourDeChamp(jour),
    au: jourDeChamp(jour),
    journeeEntiere: true,
    heureDebut: '08:00',
    heureFin: '17:00',
    motif: '',
  })
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<Error>()
  const [echecs, setEchecs] = useState<string[]>([])
  const [blocPourCreation, setBlocPourCreation] = useState<number>()

  const semaine = semaineDe(jour)
  const indexJour = (jour.getDay() + 6) % 7
  const ouvertes = (missions.data ?? []).filter(
    (m) => (m.statut === 'ajoutee' || m.statut === 'en_cours') && couvreJour(m.date_debut, m.date_fin, jour),
  )
  // Une seule mission ouverte ce jour-là : elle est choisie d'avance.
  const effectifs = blocs.map((b) => (b.idMission === '' && ouvertes.length === 1 ? { ...b, idMission: String(ouvertes[0].id_mission) } : b))
  const missionDe = (b: DonneesCreneau) => (missions.data ?? []).find((m) => String(m.id_mission) === b.idMission)

  /** Un jour de répétition n'est proposé que si toutes les missions choisies sont ouvertes ce jour-là. */
  const jourPossible = (i: number) =>
    effectifs.every((b) => {
      const m = missionDe(b)
      return m === undefined || couvreJour(m.date_debut, m.date_fin, semaine[i])
    })

  function modifierBloc(cle: number, modification: Partial<DonneesCreneau>) {
    setBlocs(effectifs.map((b) => (b.cle === cle ? { ...b, ...modification } : b)))
  }

  function ajouterBloc() {
    setBlocs([...effectifs, { cle: prochaineCle.current++, idMission: '', debut: '08:00', fin: '17:00', pause: '', note: '' }])
  }

  function basculerJour(i: number) {
    const suivant = new Set(repetes)
    if (!suivant.delete(i)) suivant.add(i)
    setRepetes(suivant)
  }

  const autres = semaine.map((_, i) => i).filter((i) => i !== indexJour && jourPossible(i))
  const toutSelectionne = autres.length > 0 && autres.every((i) => repetes.has(i))

  async function creerCreneaux() {
    for (const b of effectifs) {
      if (b.idMission === '') return setErreur(new Error('Choisissez un poste pour chaque créneau.'))
      if (dureeMinutes(b.debut, b.fin, b.pause === '' ? 0 : Number(b.pause)) === null) {
        return setErreur(new Error('Vérifiez les horaires : la pause doit être plus courte que le créneau.'))
      }
    }
    setEnCours(true)
    setErreur(undefined)
    setEchecs([])
    const indices = [indexJour, ...[...repetes].filter(jourPossible)].sort((a, b) => a - b)
    const creees: number[] = []
    const refus: string[] = []
    for (const b of effectifs) {
      const mission = missionDe(b)!
      for (const i of indices) {
        const { debut, fin } = bornesDuCreneau(semaine[i], b.debut, b.fin)
        try {
          const a = await proposerAffectation(mission.id_mission, interimaire.id, {
            debut,
            fin,
            pause_minutes: b.pause === '' ? 0 : Number(b.pause),
            note: b.note.trim() || undefined,
          })
          creees.push(a.id_affectation)
        } catch (e) {
          refus.push(`${majuscule(jourCourt.format(semaine[i]))} · ${mission.metier} : ${(e as Error).message}`)
        }
      }
    }
    if (validerDirect) {
      for (const id of creees) {
        try {
          await validerAffectation(id)
        } catch (e) {
          refus.push(`Validation impossible : ${(e as Error).message}`)
        }
      }
    }
    setEnCours(false)
    if (creees.length > 0) {
      onChange()
      informer(
        `${creees.length} créneau${creees.length > 1 ? 'x' : ''} ${validerDirect ? 'validé' : 'proposé'}${creees.length > 1 ? 's' : ''} pour ${interimaire.nom}${validerDirect ? '' : ' : à valider dans « À valider »'}.`,
      )
    }
    if (refus.length === 0) onFermer()
    else setEchecs(refus)
  }

  async function declarerAbsence() {
    const { debut, fin } = bornesAbsence(dateDeChamp(absence.du), dateDeChamp(absence.au), absence.journeeEntiere, absence.heureDebut, absence.heureFin)
    if (fin <= debut) return setErreur(new Error('L’absence doit finir après son début.'))
    setEnCours(true)
    setErreur(undefined)
    try {
      await declarerIndisponibilite(interimaire.id, { debut, fin, motif: absence.motif.trim() || null })
      informer(`Absence déclarée pour ${interimaire.nom}.`)
      onChange()
      onFermer()
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  return (
    <Modal titre={`Ajouter un créneau de travail pour ${interimaire.nom}`} onFermer={onFermer}>
      <div className="creneau-dialog">
        <button type="button" className="fermer-dialogue" aria-label="Fermer" onClick={onFermer}>
          ×
        </button>
        <p className="muted" style={{ margin: '0 0 var(--w2k-space-3)' }}>
          {majuscule(jourComplet.format(jour))}
        </p>

        <div className="onglets" role="tablist" aria-label="Type d'ajout">
          <button type="button" role="tab" aria-selected={onglet === 'creneau'} onClick={() => setOnglet('creneau')}>
            Créneau
          </button>
          <button type="button" role="tab" aria-selected={onglet === 'absence'} onClick={() => setOnglet('absence')}>
            Absence
          </button>
        </div>

        {missions.error && <ErrorBanner error={missions.error} />}
        {erreur && <ErrorBanner error={erreur} />}
        {echecs.length > 0 && (
          <div className="alerte" role="alert">
            <span aria-hidden="true">⚠</span>
            <div>
              <div>Certains créneaux n'ont pas pu être créés (les autres le sont, le planning est à jour) :</div>
              <ul className="liste-simple">
                {echecs.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {onglet === 'creneau' ? (
          <div role="tabpanel" aria-label="Créneau">
            {effectifs.map((b) => (
              <BlocCreneau
                key={b.cle}
                donnees={b}
                missions={ouvertes}
                onChange={(modification) => modifierBloc(b.cle, modification)}
                onCreerPoste={() => setBlocPourCreation(b.cle)}
                onSupprimer={effectifs.length > 1 ? () => setBlocs(effectifs.filter((x) => x.cle !== b.cle)) : undefined}
              />
            ))}
            {missions.loading && !missions.data && <p className="muted small">Chargement des postes…</p>}
            {missions.data && ouvertes.length === 0 && (
              <p className="muted small">Aucun poste ouvert ce jour-là : créez-en un avec « Créer un poste ».</p>
            )}

            <button type="button" className="lien-bouton" onClick={ajouterBloc}>
              + Ajouter un autre créneau
            </button>

            <fieldset className="repeter">
              <legend>Répéter le créneau</legend>
              <div className="jours-repetes">
                {LETTRES_JOURS.map((lettre, i) => {
                  const choisi = i === indexJour || repetes.has(i)
                  const possible = i === indexJour || jourPossible(i)
                  return (
                    <button
                      key={lettre}
                      type="button"
                      className="puce-jour"
                      aria-pressed={choisi}
                      aria-label={`${lettre} ${jourCourt.format(semaine[i])}`}
                      disabled={i === indexJour || !possible}
                      title={!possible ? 'Hors des dates du poste' : i === indexJour ? 'Le jour choisi' : undefined}
                      onClick={() => basculerJour(i)}
                    >
                      {lettre}
                    </button>
                  )
                })}
                <button
                  type="button"
                  className="puce-jour puce-large"
                  disabled={autres.length === 0}
                  onClick={() => setRepetes(toutSelectionne ? new Set() : new Set(autres))}
                >
                  {toutSelectionne ? 'Tout désélectionner' : 'Tout sélectionner'}
                </button>
              </div>
            </fieldset>

            <label className="choix">
              <input type="checkbox" checked={validerDirect} onChange={(e) => setValiderDirect(e.target.checked)} />
              Valider tout de suite (sinon, à valider dans « À valider »)
            </label>
          </div>
        ) : (
          <div role="tabpanel" aria-label="Absence">
            <OngletAbsence donnees={absence} onChange={(modification) => setAbsence({ ...absence, ...modification })} />
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="button" className="btn" disabled={enCours} onClick={onglet === 'creneau' ? creerCreneaux : declarerAbsence}>
            {enCours ? 'Création…' : 'Créer'}
          </button>
        </div>
      </div>

      {blocPourCreation !== undefined && (
        <MissionForm
          onAnnuler={() => setBlocPourCreation(undefined)}
          onValider={async (saisie) => {
            const cree = await creerMission(saisie)
            setBlocs(effectifs.map((b) => (b.cle === blocPourCreation ? { ...b, idMission: String(cree.id_mission) } : b)))
            setBlocPourCreation(undefined)
            missions.reload()
          }}
        />
      )}
    </Modal>
  )
}
