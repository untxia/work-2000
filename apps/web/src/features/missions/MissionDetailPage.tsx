import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Lien } from '../../components/Lien'
import {
  affectationsDeMission,
  changerStatutMission,
  interimairesDisponibles,
  modifierMission,
  obtenirMission,
  preparerAnnonce,
  proposerAffectation,
  proposerAutomatiquement,
} from '../../api/missions'
import type { Affectation, StatutMission } from '../../api/types'
import { AffectationBadge } from '../../components/AffectationBadge'
import { ReponseInterimaire } from '../../components/ReponseInterimaire'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatPeriode } from '../../lib/format'
import { LIBELLES_ORIGINE, LIBELLES_STATUT_MISSION, TRANSITIONS_MISSION } from '../../lib/libelles'
import { AbsenceDialog } from './AbsenceDialog'
import { MissionForm } from './MissionForm'
import { useActionsAffectation } from './useActionsAffectation'
import { attributsPersonne } from '../apercu/carte'

const ACTION_STATUT: Record<StatutMission, string> = {
  ajoutee: 'Remettre en « ajoutée »',
  en_cours: 'Démarrer la mission',
  finie: 'Terminer la mission',
  annulee: 'Annuler la mission',
}

/** Une mission : ses créneaux, l'état des postes et les intérimaires disponibles à proposer. */
export function MissionDetailPage() {
  const id = Number(useParams().id)
  const mission = useAsync(() => obtenirMission(id), [id])
  const affectations = useAsync(() => affectationsDeMission(id), [id])
  const disponibles = useAsync(() => interimairesDisponibles(id), [id])
  const [erreurAction, setErreurAction] = useState<Error>()
  const [absence, setAbsence] = useState<Affectation>()
  const [info, setInfo] = useState<string>()
  const [edition, setEdition] = useState(false)

  const toutRecharger = () => {
    mission.reload()
    affectations.reload()
    disponibles.reload()
  }
  const actions = useActionsAffectation(toutRecharger)

  if (mission.error) return <ErrorBanner error={mission.error} />
  const m = mission.data
  if (!m) return <p className="muted">Chargement…</p>

  const validees = (affectations.data ?? []).filter((a) => a.statut === 'valide').length
  const termine = m.statut === 'finie' || m.statut === 'annulee'

  async function agir(action: () => Promise<unknown>) {
    setErreurAction(undefined)
    try {
      await action()
      toutRecharger()
    } catch (e) {
      setErreurAction(e as Error)
    }
  }

  return (
    <>
      <div className="fil">
        <Lien to="/missions">Missions</Lien> › {m.metier} · {m.entreprise_nom}
      </div>
      <div className="entete">
        <h1>
          {m.metier} — {m.localisation}
        </h1>
        <div className="actions">
          {!termine && (
            <button type="button" className="btn secondaire" onClick={() => setEdition(true)}>
              Modifier
            </button>
          )}
          {TRANSITIONS_MISSION[m.statut].map((suivant) => (
            <button
              key={suivant}
              type="button"
              className={suivant === 'annulee' ? 'btn danger' : 'btn secondaire'}
              onClick={() => agir(() => changerStatutMission(id, suivant))}
            >
              {ACTION_STATUT[suivant]}
            </button>
          ))}
        </div>
      </div>

      {erreurAction && <ErrorBanner error={erreurAction} />}
      {actions.erreur && <ErrorBanner error={actions.erreur} />}
      {actions.message && <div className="info">{actions.message}</div>}
      {info && (
        <div className="info">
          {info} <Lien to="/messages">Voir les messages</Lien>
        </div>
      )}

      <section className="card" aria-labelledby="titre-mission">
        <h2 id="titre-mission">Mission</h2>
        <p style={{ margin: 0 }}>
          {m.entreprise_nom}
          <br />
          {formatPeriode(m.date_debut, m.date_fin)}
        </p>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Statut : {LIBELLES_STATUT_MISSION[m.statut]} · Postes pourvus : {validees} / {m.nombre_postes}
        </p>
      </section>

      <section aria-labelledby="titre-creneaux">
        <h2 id="titre-creneaux">Intérimaires sur la mission</h2>
        {affectations.error && <ErrorBanner error={affectations.error} />}
        {affectations.data?.length === 0 && <div className="card vide">Aucun intérimaire proposé pour l'instant.</div>}
        {affectations.data && affectations.data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Intérimaire</th>
                <th>Créneau</th>
                <th>Proposé par</th>
                <th>Statut</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {affectations.data.map((a) => (
                <tr key={a.id_affectation}>
                  <td>
                    <Lien to={`/interimaires/${a.id_interimaire}`} {...attributsPersonne('interimaire', a.id_interimaire)}>
                      {a.interimaire_nom}
                    </Lien>
                    {a.motif && <div className="small muted">{a.motif}</div>}
                    <ReponseInterimaire affectation={a} />
                    {a.statut === 'propose' && a.alertes.length > 0 && (
                      <div className="small muted">⚠ {a.alertes.join(' ; ')}</div>
                    )}
                  </td>
                  <td>{formatPeriode(a.debut, a.fin)}</td>
                  <td>{LIBELLES_ORIGINE[a.origine]}</td>
                  <td>
                    <AffectationBadge statut={a.statut} />
                  </td>
                  <td>
                    {a.statut === 'propose' && (
                      <>
                        <button type="button" className="btn petit" onClick={() => actions.valider(a)}>
                          Valider
                        </button>{' '}
                        <button type="button" className="btn secondaire petit" onClick={() => actions.annuler(a)}>
                          Annuler
                        </button>
                      </>
                    )}
                    {a.statut === 'valide' && (
                      <>
                        <button type="button" className="btn secondaire petit" onClick={() => actions.annuler(a)}>
                          Annuler
                        </button>{' '}
                        <button type="button" className="btn secondaire petit" onClick={() => setAbsence(a)}>
                          Absence
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {!termine && (
        <section aria-labelledby="titre-dispo" style={{ marginTop: 24 }}>
          <div className="entete">
            <h2 id="titre-dispo" style={{ margin: 0 }}>
              Disponibles pour cette mission
            </h2>
            <div className="actions">
              <button
                type="button"
                className="btn secondaire"
                onClick={() =>
                  agir(async () => {
                    const { nombre } = await preparerAnnonce(id)
                    setInfo(
                      nombre === 0
                        ? "Personne de nouveau à annoncer pour cette mission."
                        : `${nombre} annonce${nombre > 1 ? 's' : ''} préparée${nombre > 1 ? 's' : ''} : à valider dans Messages avant envoi.`,
                    )
                  })
                }
              >
                Préparer l'annonce
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => agir(() => proposerAutomatiquement(id))}
                disabled={validees >= m.nombre_postes}
              >
                Faire proposer par l'agent
              </button>
            </div>
          </div>
          <p className="small muted">
            Intérimaires sans créneau validé qui chevauche la mission. Proposer ne réserve pas : seule la validation
            occupe le planning. L'agent propose les meilleurs pour les postes restants et explique chaque choix ; vous
            validez.
          </p>
          {disponibles.error && <ErrorBanner error={disponibles.error} />}
          {disponibles.data?.length === 0 && <div className="card vide">Aucun intérimaire disponible.</div>}
          {disponibles.data && disponibles.data.length > 0 && (
            <table>
              <thead>
                <tr>
                  <th>Intérimaire</th>
                  <th>Dossier</th>
                  <th>Consentement</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {disponibles.data.map((d) => (
                  <tr key={d.id_interimaire}>
                    <td>
                      <Lien to={`/interimaires/${d.id_interimaire}`} {...attributsPersonne('interimaire', d.id_interimaire)}>
                        {d.prenom} {d.nom}
                      </Lien>
                    </td>
                    <td>
                      {d.dossier_complet ? (
                        <span className="badge ok">✔ Complet</span>
                      ) : (
                        <span className="badge warn">⚠ Incomplet</span>
                      )}
                    </td>
                    <td>
                      {d.consentement_contact ? (
                        <span className="badge ok">✔ Donné</span>
                      ) : (
                        <span className="badge ko">✖ Absent</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn secondaire petit"
                        onClick={() => agir(() => proposerAffectation(id, d.id_interimaire))}
                      >
                        Proposer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {edition && (
        <MissionForm
          initial={m}
          onAnnuler={() => setEdition(false)}
          onValider={async (saisie) => {
            await modifierMission(id, {
              metier: saisie.metier,
              localisation: saisie.localisation,
              date_debut: saisie.date_debut,
              date_fin: saisie.date_fin,
              nombre_postes: saisie.nombre_postes,
            })
            setEdition(false)
            toutRecharger()
          }}
        />
      )}

      {absence && (
        <AbsenceDialog
          affectation={absence}
          onFermer={() => setAbsence(undefined)}
          onFait={(resultat) => {
            setAbsence(undefined)
            setInfo(
              resultat.remplacement
                ? `${resultat.absente.interimaire_nom} est signalé(e) absent(e). Remplaçant proposé : ${resultat.remplacement.interimaire_nom} (à valider dans « À valider »).`
                : `${resultat.absente.interimaire_nom} est signalé(e) absent(e). Aucun remplaçant proposé.`,
            )
            toutRecharger()
          }}
        />
      )}
    </>
  )
}
