import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lien } from '../../components/Lien'
import { creerPerimetre, listerPerimetres, supprimerPerimetre } from '../../api/perimetres'
import type { Perimetre } from '../../api/types'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { PerimetreForm } from './PerimetreForm'

/** Liste des périmètres de recherche : créer, ouvrir, supprimer. */
export function PerimetresPage() {
  const { data: perimetres, error, loading, reload } = useAsync(listerPerimetres, [])
  const navigate = useNavigate()
  const [creation, setCreation] = useState(false)
  const [asupprimer, setAsupprimer] = useState<Perimetre>()
  const [erreurAction, setErreurAction] = useState<Error>()

  async function supprimer(perimetre: Perimetre) {
    try {
      await supprimerPerimetre(perimetre.id_perimetre)
      setAsupprimer(undefined)
      reload()
    } catch (e) {
      setAsupprimer(undefined)
      setErreurAction(e as Error)
    }
  }

  return (
    <>
      <div className="entete">
        <h1>Périmètres</h1>
        <button type="button" className="btn" onClick={() => setCreation(true)}>
          + Créer un périmètre
        </button>
      </div>

      {error && <ErrorBanner error={error} />}
      {erreurAction && <ErrorBanner error={erreurAction} />}
      {loading && !perimetres && <p className="muted">Chargement…</p>}

      {perimetres?.length === 0 && (
        <div className="card vide">Aucun périmètre. Créez-en un pour trouver des candidats.</div>
      )}

      {perimetres && perimetres.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Métier</th>
              <th>ROME</th>
              <th>Lieu</th>
              <th>Rayon</th>
              <th>Exp. min</th>
              <th>Compétences</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {perimetres.map((p) => {
              const obligatoires = p.competences.filter((c) => c.obligatoire).length
              return (
                <tr key={p.id_perimetre}>
                  <td>
                    <Lien to={`/perimetres/${p.id_perimetre}`}>{p.metier ?? 'Sans métier'}</Lien>
                  </td>
                  <td className="mono">{p.code_rome ?? '—'}</td>
                  <td>{p.localisation}</td>
                  <td>{p.rayon_km !== null ? `${p.rayon_km} km` : '—'}</td>
                  <td>{p.experience_min !== null ? `${p.experience_min} ans` : '—'}</td>
                  <td>
                    {p.competences.length}
                    {obligatoires > 0 && ` (${obligatoires} oblig.)`}
                  </td>
                  <td>
                    <button type="button" className="btn secondaire petit" onClick={() => setAsupprimer(p)}>
                      Supprimer
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {creation && (
        <PerimetreForm
          onAnnuler={() => setCreation(false)}
          onValider={async (saisie) => {
            const cree = await creerPerimetre(saisie)
            navigate(`/perimetres/${cree.id_perimetre}`)
          }}
        />
      )}

      {asupprimer && (
        <ConfirmDialog
          titre="Supprimer le périmètre"
          message={`Supprimer « ${asupprimer.metier ?? 'Sans métier'} — ${asupprimer.localisation} » ? Ses compétences et son classement seront supprimés ; les envois déjà faits sont conservés.`}
          libelleConfirmer="Supprimer"
          onConfirmer={() => supprimer(asupprimer)}
          onAnnuler={() => setAsupprimer(undefined)}
        />
      )}
    </>
  )
}
