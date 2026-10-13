import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Lien } from '../../components/Lien'
import {
  ajouterCompetenceCandidat,
  ajouterInterdiction,
  listerInterdictions,
  modifierCandidat,
  obtenirCandidat,
  retirerCompetenceCandidat,
  retirerInterdiction,
  supprimerCandidat,
} from '../../api/candidats'
import { listerCompetences } from '../../api/competences'
import { listerEntreprises } from '../../api/entreprises'
import { listerEnvois } from '../../api/envois'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { ScoreBadge } from '../../components/ScoreBadge'
import { StatutBadge } from '../../components/StatutBadge'
import { useAsync } from '../../hooks/useAsync'
import { formatDate } from '../../lib/format'
import { LIBELLES_CANAL } from '../../lib/libelles'
import { CandidatForm } from './CandidatForm'

/** Fiche candidat : identité, consentement, compétences, interdictions et envois reçus. */
export function CandidatDetailPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const candidat = useAsync(() => obtenirCandidat(id), [id])
  const referentiel = useAsync(listerCompetences, [])
  const interdictions = useAsync(() => listerInterdictions(id), [id])
  const entreprises = useAsync(listerEntreprises, [])
  const envois = useAsync(() => listerEnvois(), [id])

  const [edition, setEdition] = useState(false)
  const [suppression, setSuppression] = useState(false)
  const [competence, setCompetence] = useState('')
  const [entrepriseInterdite, setEntrepriseInterdite] = useState('')
  const [raison, setRaison] = useState('')
  const [erreurAction, setErreurAction] = useState<Error>()

  if (candidat.error) return <ErrorBanner error={candidat.error} />
  const c = candidat.data
  if (!c) return <p className="muted">Chargement…</p>

  async function agir(action: () => Promise<unknown>, apres: () => void) {
    setErreurAction(undefined)
    try {
      await action()
      apres()
    } catch (e) {
      setErreurAction(e as Error)
    }
  }

  const nomCompetence = (idCompetence: number) =>
    referentiel.data?.find((x) => x.id_competence === idCompetence)?.nom ?? `Compétence ${idCompetence}`
  const nomEntreprise = (idEntreprise: number) =>
    entreprises.data?.find((x) => x.id_entreprise === idEntreprise)?.nom ?? `Entreprise ${idEntreprise}`
  const disponibles = (referentiel.data ?? []).filter((x) => !c.competences.includes(x.id_competence))
  const dejaInterdites = new Set((interdictions.data ?? []).map((i) => i.id_entreprise))
  const entreprisesProposables = (entreprises.data ?? []).filter((e) => !dejaInterdites.has(e.id_entreprise))
  const envoisRecus = (envois.data ?? []).filter((e) => e.id_candidat === id)

  const ajouterCompetence = (e: FormEvent) => {
    e.preventDefault()
    return agir(() => ajouterCompetenceCandidat(id, Number(competence)), () => {
      setCompetence('')
      candidat.reload()
    })
  }

  const interdire = (e: FormEvent) => {
    e.preventDefault()
    return agir(
      () => ajouterInterdiction(id, Number(entrepriseInterdite), raison.trim() || null),
      () => {
        setEntrepriseInterdite('')
        setRaison('')
        interdictions.reload()
      },
    )
  }

  return (
    <>
      <div className="fil">
        <Lien to="/candidats">Candidats</Lien> › {c.prenom} {c.nom}
      </div>
      <div className="entete">
        <h1>
          {c.prenom} {c.nom}
        </h1>
        <div className="actions">
          <button type="button" className="btn secondaire" onClick={() => setEdition(true)}>
            Modifier
          </button>
          <button type="button" className="btn danger" onClick={() => setSuppression(true)}>
            Supprimer…
          </button>
        </div>
      </div>
      {erreurAction && <ErrorBanner error={erreurAction} />}

      <section className="card" aria-labelledby="titre-identite">
        <h2 id="titre-identite">Identité</h2>
        <p style={{ margin: 0 }}>
          {c.email}
          <br />
          {c.telephone ?? 'Téléphone non renseigné'}
          <br />
          {c.localisation}
        </p>
        <p className="small muted">
          {[c.metier, c.titre_poste, c.code_rome && `ROME ${c.code_rome}`].filter(Boolean).join(' · ') ||
            'Métier non renseigné'}
          {c.experience_annees !== null && ` · ${c.experience_annees} ans d'expérience`} · {c.statut_disponibilite} ·
          Canal habituel : {c.canal_prefere ? LIBELLES_CANAL[c.canal_prefere] : 'aucun'}
        </p>
        <p style={{ marginBottom: 0 }}>
          {c.consentement_envoi ? (
            <span className="badge ok">✔ Accepte que son profil soit proposé</span>
          ) : (
            <span className="badge ko">✖ Consentement absent : aucun envoi possible</span>
          )}
        </p>
      </section>

      <section className="card" aria-labelledby="titre-comp">
        <h2 id="titre-comp">Compétences</h2>
        {referentiel.error && <ErrorBanner error={referentiel.error} />}
        {c.competences.length === 0 ? (
          <p className="muted">Aucune compétence.</p>
        ) : (
          <div>
            {c.competences.map((idCompetence) => (
              <span key={idCompetence} className="pastille">
                {nomCompetence(idCompetence)}
                <button
                  type="button"
                  aria-label={`Retirer ${nomCompetence(idCompetence)}`}
                  onClick={() => agir(() => retirerCompetenceCandidat(id, idCompetence), candidat.reload)}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
        <form onSubmit={ajouterCompetence} className="filtres">
          <div className="champ">
            <label htmlFor="cand-competence">Ajouter une compétence</label>
            <select id="cand-competence" value={competence} onChange={(e) => setCompetence(e.target.value)}>
              <option value="">Choisir…</option>
              {disponibles.map((x) => (
                <option key={x.id_competence} value={x.id_competence}>
                  {x.nom}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn secondaire" disabled={competence === ''}>
            Ajouter
          </button>
        </form>
      </section>

      <section className="card" aria-labelledby="titre-interdictions">
        <h2 id="titre-interdictions">Interdictions</h2>
        <p className="small muted">Une entreprise où le candidat est interdit ne peut pas recevoir son profil.</p>
        {interdictions.error && <ErrorBanner error={interdictions.error} />}
        {interdictions.data && interdictions.data.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Entreprise</th>
                <th>Raison</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {interdictions.data.map((i) => (
                <tr key={i.id_interdiction}>
                  <td>{nomEntreprise(i.id_entreprise)}</td>
                  <td className="muted">{i.raison ?? '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn secondaire petit"
                      onClick={() => agir(() => retirerInterdiction(id, i.id_interdiction), interdictions.reload)}
                    >
                      Lever
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <form onSubmit={interdire} className="filtres" style={{ marginTop: 16 }}>
          <div className="champ">
            <label htmlFor="interdire-entreprise">Interdire chez</label>
            <select
              id="interdire-entreprise"
              value={entrepriseInterdite}
              onChange={(e) => setEntrepriseInterdite(e.target.value)}
            >
              <option value="">Choisir une entreprise…</option>
              {entreprisesProposables.map((e) => (
                <option key={e.id_entreprise} value={e.id_entreprise}>
                  {e.nom}
                </option>
              ))}
            </select>
          </div>
          <div className="champ">
            <label htmlFor="interdire-raison">Raison (facultative)</label>
            <input id="interdire-raison" type="text" value={raison} onChange={(e) => setRaison(e.target.value)} />
          </div>
          <button type="submit" className="btn secondaire" disabled={entrepriseInterdite === ''}>
            Interdire
          </button>
        </form>
      </section>

      <section className="card" aria-labelledby="titre-envois">
        <h2 id="titre-envois">Envois reçus</h2>
        {envois.error && <ErrorBanner error={envois.error} />}
        {envoisRecus.length === 0 ? (
          <p className="muted">Ce profil n'a pas encore été proposé.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Entreprise</th>
                <th>Canal</th>
                <th>Score</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {envoisRecus.map((e) => (
                <tr key={e.id_envoi}>
                  <td>{formatDate(e.date_envoi)}</td>
                  <td>{e.entreprise_nom}</td>
                  <td>{LIBELLES_CANAL[e.canal]}</td>
                  <td>{e.score !== null ? <ScoreBadge score={e.score} /> : '—'}</td>
                  <td>
                    <StatutBadge statut={e.statut} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {edition && (
        <CandidatForm
          initial={c}
          onAnnuler={() => setEdition(false)}
          onValider={async (saisie) => {
            await modifierCandidat(id, saisie)
            setEdition(false)
            candidat.reload()
          }}
        />
      )}

      {suppression && (
        <ConfirmDialog
          titre="Supprimer le candidat"
          message="Son nom, son email et son téléphone seront anonymisés. L'historique des envois est conservé, sans identité. Cette action est définitive."
          confirmation="Je confirme la suppression définitive de ce candidat"
          libelleConfirmer="Supprimer définitivement"
          onConfirmer={() =>
            agir(
              () => supprimerCandidat(id),
              () => navigate('/candidats'),
            ).finally(() => setSuppression(false))
          }
          onAnnuler={() => setSuppression(false)}
        />
      )}
    </>
  )
}
