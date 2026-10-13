import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lien } from '../../components/Lien'
import { creerCandidat, listerCandidats } from '../../api/candidats'
import type { CandidatSaisie } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { attributsCarte } from '../apercu/carte'
import { ChampRecherche } from '../../components/ChampRecherche'
import { ChargerPlus } from '../../components/ChargerPlus'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useListePaginee } from '../../hooks/useListePaginee'
import { LIBELLES_CANAL } from '../../lib/libelles'
import { CandidatForm } from './CandidatForm'

/** Liste des candidats (vivier). */
export function CandidatsPage() {
  const [recherche, setRecherche] = useState('')
  const { elements: candidats, error, loading, aPlus, chargementSuite, chargerPlus } = useListePaginee(
    (skip, limit) => listerCandidats({ recherche, skip, limit }),
    [recherche],
  )
  const navigate = useNavigate()
  const [creation, setCreation] = useState(false)

  return (
    <>
      <div className="entete">
        <h1>Candidats</h1>
        <button type="button" className="btn" onClick={() => setCreation(true)}>
          + Créer un candidat
        </button>
      </div>

      <div className="filtres">
        <ChampRecherche id="recherche-candidat" libelle="Rechercher" placeholder="Nom, métier, ville…" onChange={setRecherche} />
      </div>

      {error && <ErrorBanner error={error} />}
      {loading && !candidats && <p className="muted">Chargement…</p>}
      {candidats?.length === 0 && (
        <div className="card vide">
          {recherche.trim() ? 'Aucun candidat ne correspond à cette recherche.' : 'Aucun candidat. Créez-en un pour constituer le vivier.'}
        </div>
      )}

      {candidats && candidats.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Métier</th>
              <th>Ville</th>
              <th>Disponibilité</th>
              <th>Canal habituel</th>
              <th>Consentement</th>
            </tr>
          </thead>
          <tbody>
            {candidats.map((c) => (
              <tr key={c.id_candidat} {...attributsCarte('candidat', c.id_candidat)}>
                <td>
                  <div className="personne">
                    <Avatar nom={`${c.prenom} ${c.nom}`} cle={`candidat:${c.id_candidat}`} />
                    <Lien to={`/candidats/${c.id_candidat}`}>
                      {c.prenom} {c.nom}
                    </Lien>
                  </div>
                </td>
                <td>{c.metier ?? c.titre_poste ?? '—'}</td>
                <td>{c.localisation}</td>
                <td>{c.statut_disponibilite}</td>
                <td>{c.canal_prefere ? LIBELLES_CANAL[c.canal_prefere] : '—'}</td>
                <td>
                  {c.consentement_envoi ? (
                    <span className="badge ok">✔ Donné</span>
                  ) : (
                    <span className="badge ko">✖ Absent</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {candidats && candidats.length > 0 && (
        <ChargerPlus affiche={candidats.length} aPlus={aPlus} enCours={chargementSuite} onChargerPlus={chargerPlus} />
      )}

      {creation && (
        <CandidatForm
          onAnnuler={() => setCreation(false)}
          onValider={async (saisie) => {
            const cree = await creerCandidat(saisie as CandidatSaisie)
            navigate(`/candidats/${cree.id_candidat}`)
          }}
        />
      )}
    </>
  )
}
