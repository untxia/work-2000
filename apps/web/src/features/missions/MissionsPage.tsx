import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { creerMission, listerMissions } from '../../api/missions'
import type { StatutMission } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatPeriode } from '../../lib/format'
import { LIBELLES_STATUT_MISSION, STATUTS_MISSION } from '../../lib/libelles'
import { MissionForm } from './MissionForm'

/** Liste des missions, filtrable par statut. */
export function MissionsPage() {
  const [filtre, setFiltre] = useState<StatutMission | ''>('')
  const { data: missions, error, loading } = useAsync(
    () => listerMissions(filtre === '' ? undefined : filtre),
    [filtre],
  )
  const navigate = useNavigate()
  const [creation, setCreation] = useState(false)

  return (
    <>
      <div className="entete">
        <h1>Missions</h1>
        <button type="button" className="btn" onClick={() => setCreation(true)}>
          + Créer une mission
        </button>
      </div>

      <div className="filtres">
        <div className="champ">
          <label htmlFor="filtre-mission">Statut</label>
          <select
            id="filtre-mission"
            value={filtre}
            onChange={(e) => setFiltre(e.target.value as StatutMission | '')}
          >
            <option value="">Tous</option>
            {STATUTS_MISSION.map((s) => (
              <option key={s} value={s}>
                {LIBELLES_STATUT_MISSION[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <ErrorBanner error={error} />}
      {loading && !missions && <p className="muted">Chargement…</p>}
      {missions?.length === 0 && <div className="card vide">Aucune mission pour ce filtre.</div>}

      {missions && missions.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Mission</th>
              <th>Entreprise</th>
              <th>Période</th>
              <th>Postes</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {missions.map((m) => (
              <tr key={m.id_mission}>
                <td>
                  <Link to={`/missions/${m.id_mission}`}>{m.metier}</Link> · {m.localisation}
                </td>
                <td>{m.entreprise_nom}</td>
                <td>{formatPeriode(m.date_debut, m.date_fin)}</td>
                <td>{m.nombre_postes}</td>
                <td>{LIBELLES_STATUT_MISSION[m.statut]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {creation && (
        <MissionForm
          onAnnuler={() => setCreation(false)}
          onValider={async (saisie) => {
            const creee = await creerMission(saisie)
            navigate(`/missions/${creee.id_mission}`)
          }}
        />
      )}
    </>
  )
}
