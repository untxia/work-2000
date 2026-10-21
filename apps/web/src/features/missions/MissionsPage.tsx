import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lien } from '../../components/Lien'
import { creerMission, listerMissions } from '../../api/missions'
import type { StatutMission } from '../../api/types'
import { ChampRecherche } from '../../components/ChampRecherche'
import { ChoixPresentation } from '../../components/ChoixPresentation'
import { ChargerPlus } from '../../components/ChargerPlus'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Tableau } from '../../components/Tableau'
import { useListePaginee } from '../../hooks/useListePaginee'
import { usePresentation } from '../../hooks/usePresentation'
import { formatPeriode } from '../../lib/format'
import { LIBELLES_STATUT_MISSION, STATUTS_MISSION } from '../../lib/libelles'
import { MissionForm } from './MissionForm'

/** Liste des missions, filtrable par statut. */
export function MissionsPage() {
  const [filtre, setFiltre] = useState<StatutMission | ''>('')
  const [recherche, setRecherche] = useState('')
  const { elements: missions, error, loading, aPlus, chargementSuite, chargerPlus } = useListePaginee(
    (skip, limit) => listerMissions(filtre === '' ? undefined : filtre, { recherche, skip, limit }),
    [filtre, recherche],
  )
  const navigate = useNavigate()
  const [presentation, setPresentation] = usePresentation('missions')
  const [creation, setCreation] = useState(false)

  return (
    <>
      <div className="entete">
        <h1>Missions</h1>
        <div className="actions">
          <ChoixPresentation valeur={presentation} onChange={setPresentation} />
          <button type="button" className="btn" onClick={() => setCreation(true)}>
            + Créer une mission
          </button>
        </div>
      </div>

      <div className="filtres">
        <ChampRecherche id="recherche-mission" libelle="Rechercher" placeholder="Métier, ville, entreprise…" onChange={setRecherche} />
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
        <Tableau presentation={presentation}>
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
                  <Lien to={`/missions/${m.id_mission}`}>{m.metier}</Lien> · {m.localisation}
                </td>
                <td>{m.entreprise_nom}</td>
                <td>{formatPeriode(m.date_debut, m.date_fin)}</td>
                <td>{m.nombre_postes}</td>
                <td>{LIBELLES_STATUT_MISSION[m.statut]}</td>
              </tr>
            ))}
          </tbody>
        </Tableau>
      )}
      {missions && missions.length > 0 && (
        <ChargerPlus affiche={missions.length} aPlus={aPlus} enCours={chargementSuite} onChargerPlus={chargerPlus} />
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
