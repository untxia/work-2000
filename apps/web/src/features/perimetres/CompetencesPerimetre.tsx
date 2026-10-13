import { useState, type FormEvent } from 'react'
import { creerCompetence, listerCompetences } from '../../api/competences'
import { ajouterCompetence, retirerCompetence } from '../../api/perimetres'
import type { Perimetre } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'

interface Props {
  perimetre: Perimetre
  /** Appelé après chaque modification, pour recharger le périmètre. */
  onChange: () => void
}

/** Compétences d'un périmètre : obligatoires (✱, très pénalisantes pour le classement) ou souhaitées. */
export function CompetencesPerimetre({ perimetre, onChange }: Props) {
  const { data: referentiel, error, reload } = useAsync(listerCompetences, [])
  const [choix, setChoix] = useState('')
  const [obligatoire, setObligatoire] = useState(true)
  const [nouvelle, setNouvelle] = useState('')
  const [erreurAction, setErreurAction] = useState<Error>()

  const nomDe = (id: number) => referentiel?.find((c) => c.id_competence === id)?.nom ?? `Compétence ${id}`
  const liees = new Set(perimetre.competences.map((c) => c.id_competence))
  const disponibles = (referentiel ?? []).filter((c) => !liees.has(c.id_competence))

  async function agir(action: () => Promise<unknown>) {
    setErreurAction(undefined)
    try {
      await action()
    } catch (e) {
      setErreurAction(e as Error)
    }
  }

  const ajouter = (e: FormEvent) => {
    e.preventDefault()
    return agir(async () => {
      await ajouterCompetence(perimetre.id_perimetre, Number(choix), obligatoire)
      setChoix('')
      onChange()
    })
  }

  const creer = (e: FormEvent) => {
    e.preventDefault()
    return agir(async () => {
      await creerCompetence(nouvelle.trim())
      setNouvelle('')
      reload()
    })
  }

  return (
    <section className="card" aria-labelledby="titre-competences">
      <h2 id="titre-competences">Compétences</h2>
      {error && <ErrorBanner error={error} />}
      {erreurAction && <ErrorBanner error={erreurAction} />}

      {perimetre.competences.length === 0 ? (
        <p className="muted">Aucune compétence liée.</p>
      ) : (
        <div>
          {perimetre.competences.map((c) => (
            <span key={c.id_competence} className={`pastille${c.obligatoire ? ' oblig' : ''}`}>
              {c.obligatoire && <span title="Obligatoire">✱</span>}
              {nomDe(c.id_competence)}
              <button
                type="button"
                aria-label={`Retirer ${nomDe(c.id_competence)}`}
                onClick={() =>
                  agir(async () => {
                    await retirerCompetence(perimetre.id_perimetre, c.id_competence)
                    onChange()
                  })
                }
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
      <p className="small muted">✱ = obligatoire : un candidat à qui elle manque est signalé et très mal classé.</p>

      <form onSubmit={ajouter} className="filtres">
        <div className="champ">
          <label htmlFor="competence">Ajouter une compétence</label>
          <select id="competence" value={choix} onChange={(e) => setChoix(e.target.value)}>
            <option value="">Choisir…</option>
            {disponibles.map((c) => (
              <option key={c.id_competence} value={c.id_competence}>
                {c.nom}
              </option>
            ))}
          </select>
        </div>
        <label className="choix">
          <input type="checkbox" checked={obligatoire} onChange={(e) => setObligatoire(e.target.checked)} />
          Obligatoire
        </label>
        <button type="submit" className="btn secondaire" disabled={choix === ''}>
          Ajouter
        </button>
      </form>

      <form onSubmit={creer} className="filtres">
        <div className="champ">
          <label htmlFor="nouvelle">Nouvelle compétence dans le référentiel</label>
          <input id="nouvelle" type="text" value={nouvelle} onChange={(e) => setNouvelle(e.target.value)} />
        </div>
        <button type="submit" className="btn secondaire" disabled={nouvelle.trim() === ''}>
          Créer
        </button>
      </form>
    </section>
  )
}
