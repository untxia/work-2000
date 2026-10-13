import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Lien } from '../../components/Lien'
import { modifierPerimetre, obtenirPerimetre, supprimerPerimetre } from '../../api/perimetres'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { CandidatsClasses } from './CandidatsClasses'
import { CompetencesPerimetre } from './CompetencesPerimetre'
import { PerimetreForm } from './PerimetreForm'

/** Un périmètre : ses critères, ses compétences et les candidats classés. */
export function PerimetreDetailPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: perimetre, error, loading, reload } = useAsync(() => obtenirPerimetre(id), [id])
  const [edition, setEdition] = useState(false)
  const [suppression, setSuppression] = useState(false)
  const [erreurAction, setErreurAction] = useState<Error>()

  if (error) return <ErrorBanner error={error} />
  if (loading && !perimetre) return <p className="muted">Chargement…</p>
  if (!perimetre) return null

  const titre = `${perimetre.metier ?? 'Sans métier'} — ${perimetre.localisation}`
  const resume = [
    perimetre.code_rome && `ROME ${perimetre.code_rome}`,
    perimetre.rayon_km !== null && `rayon ${perimetre.rayon_km} km`,
    perimetre.experience_min !== null && `expérience min. ${perimetre.experience_min} ans`,
    perimetre.experience_max !== null && `max. ${perimetre.experience_max} ans`,
  ].filter(Boolean)

  async function supprimer() {
    try {
      await supprimerPerimetre(id)
      navigate('/perimetres')
    } catch (e) {
      setSuppression(false)
      setErreurAction(e as Error)
    }
  }

  return (
    <>
      <div className="fil">
        <Lien to="/perimetres">Périmètres</Lien> › {titre}
      </div>
      <div className="entete">
        <h1>{titre}</h1>
        <div className="actions">
          <button type="button" className="btn secondaire" onClick={() => setEdition(true)}>
            Modifier
          </button>
          <button type="button" className="btn danger" onClick={() => setSuppression(true)}>
            Supprimer
          </button>
        </div>
      </div>

      {erreurAction && <ErrorBanner error={erreurAction} />}

      <section className="card" aria-labelledby="titre-criteres">
        <h2 id="titre-criteres">Critères de recherche</h2>
        <p className="muted" style={{ margin: 0 }}>
          {resume.length > 0 ? resume.join(' · ') : 'Aucun critère complémentaire.'}
        </p>
        {perimetre.description && <p>{perimetre.description}</p>}
      </section>

      <CompetencesPerimetre perimetre={perimetre} onChange={reload} />
      <CandidatsClasses perimetre={perimetre} />

      {edition && (
        <PerimetreForm
          initial={perimetre}
          onAnnuler={() => setEdition(false)}
          onValider={async (saisie) => {
            await modifierPerimetre(id, saisie)
            setEdition(false)
            reload()
          }}
        />
      )}

      {suppression && (
        <ConfirmDialog
          titre="Supprimer le périmètre"
          message="Ses compétences et son classement seront supprimés ; les envois déjà faits sont conservés. Cette action est définitive."
          libelleConfirmer="Supprimer"
          onConfirmer={supprimer}
          onAnnuler={() => setSuppression(false)}
        />
      )}
    </>
  )
}
