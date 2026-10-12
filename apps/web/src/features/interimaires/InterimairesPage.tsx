import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { creerInterimaire, listerInterimaires } from '../../api/interimaires'
import type { InterimaireSaisie } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatDate } from '../../lib/format'
import { LIBELLES_CANAL } from '../../lib/libelles'
import { InterimaireForm } from './InterimaireForm'

/** Liste des intérimaires. RIB et numéro de sécu n'y apparaissent jamais. */
export function InterimairesPage() {
  const { data: interimaires, error, loading } = useAsync(listerInterimaires, [])
  const navigate = useNavigate()
  const [creation, setCreation] = useState(false)

  return (
    <>
      <div className="entete">
        <h1>Intérimaires</h1>
        <button type="button" className="btn" onClick={() => setCreation(true)}>
          + Créer un intérimaire
        </button>
      </div>

      {error && <ErrorBanner error={error} />}
      {loading && !interimaires && <p className="muted">Chargement…</p>}
      {interimaires?.length === 0 && <div className="card vide">Aucun intérimaire. Créez-en un pour constituer un dossier.</div>}

      {interimaires && interimaires.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Ville</th>
              <th>Contact</th>
              <th>Canal habituel</th>
              <th>Consentement</th>
              <th>Dernier contact</th>
            </tr>
          </thead>
          <tbody>
            {interimaires.map((i) => (
              <tr key={i.id_interimaire}>
                <td>
                  <Link to={`/interimaires/${i.id_interimaire}`}>
                    {i.prenom} {i.nom}
                  </Link>
                </td>
                <td>{i.localisation ?? '—'}</td>
                <td>{i.telephone ?? i.email}</td>
                <td>{i.canal_prefere ? LIBELLES_CANAL[i.canal_prefere] : '—'}</td>
                <td>
                  {i.consentement_contact ? (
                    <span className="badge ok">✔ Donné</span>
                  ) : (
                    <span className="badge ko">✖ Absent</span>
                  )}
                </td>
                <td>{formatDate(i.date_dernier_contact)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {creation && (
        <InterimaireForm
          onAnnuler={() => setCreation(false)}
          onValider={async (saisie) => {
            const cree = await creerInterimaire(saisie as InterimaireSaisie)
            navigate(`/interimaires/${cree.id_interimaire}`)
          }}
        />
      )}
    </>
  )
}
