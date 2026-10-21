import { useState } from 'react'
import { ApiError } from '../../api/client'
import { listerMissions, proposerAffectation } from '../../api/missions'
import type { Mission } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useNotifications } from '../../components/Notifications'
import { useAsync } from '../../hooks/useAsync'
import { ajouterJours, couvreJour, versIsoLocal } from '../../lib/calendrier'
import { couleurTheme } from '../../lib/couleurs'
import { formatPeriode } from '../../lib/format'

const jourLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

interface Props {
  interimaire: { id: number; nom: string }
  jour: Date
  /** Missions sur lesquelles la personne a déjà un créneau : elles ne sont pas reproposées. */
  dejaSurMissions: ReadonlySet<number>
  onFermer: () => void
  /** Appelé après une proposition créée : l'écran recharge le planning. */
  onFait: () => void
}

/**
 * « + » d'une case du planning : choisir une mission ouverte ce jour-là pour y proposer l'intérimaire.
 * La personne est seulement **proposée** (comme par l'agent) : un humain la valide dans « À valider ». Le créneau est
 * celui de toute la mission, ou seulement ce jour au choix. Les contrôles (indisponibilité, chevauchement) sont ceux
 * de l'API et s'affichent tels quels.
 */
export function AssignerDialog({ interimaire, jour, dejaSurMissions, onFermer, onFait }: Props) {
  const missions = useAsync(() => listerMissions(undefined, { limit: 100 }), [])
  const { informer } = useNotifications()
  const [seulementCeJour, setSeulementCeJour] = useState(false)
  const [enCours, setEnCours] = useState<number>()
  const [erreur, setErreur] = useState<Error>()

  const ouvertes = (missions.data ?? []).filter(
    (m) =>
      (m.statut === 'ajoutee' || m.statut === 'en_cours') &&
      couvreJour(m.date_debut, m.date_fin, jour) &&
      !dejaSurMissions.has(m.id_mission),
  )

  async function proposer(m: Mission) {
    setEnCours(m.id_mission)
    setErreur(undefined)
    try {
      const debutJour = jour
      const finJour = ajouterJours(jour, 1)
      const creneau = seulementCeJour
        ? {
            debut: versIsoLocal(new Date(Math.max(new Date(m.date_debut).getTime(), debutJour.getTime()))),
            fin: versIsoLocal(new Date(Math.min(new Date(m.date_fin).getTime(), finJour.getTime()))),
          }
        : undefined
      const a = await proposerAffectation(m.id_mission, interimaire.id, creneau)
      informer(
        a.alertes.length > 0
          ? `${interimaire.nom} est proposé(e) sur « ${m.metier} ». À régulariser : ${a.alertes.join(' ; ')}.`
          : `${interimaire.nom} est proposé(e) sur « ${m.metier} ». À valider dans « À valider ».`,
      )
      onFait()
    } catch (e) {
      setErreur(e as Error)
      setEnCours(undefined)
    }
  }

  return (
    <Modal titre={`Assigner ${interimaire.nom} le ${jourLong.format(jour)}`} onFermer={onFermer}>
      <p className="muted small">
        Choisissez la mission : la personne est <b>proposée</b>, puis validée dans « À valider ».
      </p>
      {missions.error && <ErrorBanner error={missions.error} />}
      {erreur && <ErrorBanner error={erreur instanceof ApiError ? new Error(erreur.detail) : erreur} />}
      {missions.loading && !missions.data && <p className="muted">Chargement des missions…</p>}
      {missions.data && ouvertes.length === 0 && (
        <p className="muted">Aucune mission ouverte ce jour-là{dejaSurMissions.size > 0 ? ' (hors celles où la personne est déjà proposée)' : ''}.</p>
      )}
      {ouvertes.length > 0 && (
        <>
          <label className="choix">
            <input type="checkbox" checked={seulementCeJour} onChange={(e) => setSeulementCeJour(e.target.checked)} />
            Seulement ce jour (sinon, toute la mission)
          </label>
          <ul className="liste-missions-ouvertes">
            {ouvertes.map((m) => (
              <li key={m.id_mission} style={{ ['--couleur' as string]: couleurTheme(m.entreprise_secteur) }}>
                <div>
                  <b>{m.metier}</b> · {m.entreprise_nom}
                  <div className="small muted">
                    {m.localisation} · {formatPeriode(m.date_debut, m.date_fin)} · {m.nombre_postes} poste{m.nombre_postes > 1 ? 's' : ''}
                  </div>
                </div>
                <button type="button" className="btn petit" disabled={enCours !== undefined} onClick={() => proposer(m)}>
                  {enCours === m.id_mission ? 'Proposition…' : 'Proposer'}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={onFermer}>
          Fermer
        </button>
      </div>
    </Modal>
  )
}
