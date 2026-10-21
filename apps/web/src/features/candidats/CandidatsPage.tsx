import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lien } from '../../components/Lien'
import { creerCandidat, listerCandidats } from '../../api/candidats'
import type { CandidatSaisie } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { attributsCarte } from '../apercu/carte'
import { ChampRecherche } from '../../components/ChampRecherche'
import { ChoixPresentation } from '../../components/ChoixPresentation'
import { VuesEnregistrees } from '../../components/VuesEnregistrees'
import { ChargerPlus } from '../../components/ChargerPlus'
import { BarreSelection } from '../../components/BarreSelection'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Tableau } from '../../components/Tableau'
import { EtatVide } from '../../components/EtatVide'
import { Squelette } from '../../components/Squelette'
import { useSelection } from '../../hooks/useSelection'
import { enCsv, telecharger } from '../../lib/csv'
import { NouveauMessageDialog } from '../messages/NouveauMessageDialog'
import { useListePaginee } from '../../hooks/useListePaginee'
import { usePresentation } from '../../hooks/usePresentation'
import { LIBELLES_CANAL } from '../../lib/libelles'
import { CandidatForm } from './CandidatForm'

/** Liste des candidats (vivier). */
export function CandidatsPage() {
  const [recherche, setRecherche] = useState('')
  // Appliquer une vue enregistrée remplace le texte du champ : `version` recrée le champ avec cette valeur.
  const [vue, setVue] = useState({ texte: '', version: 0 })
  const { elements: candidats, error, loading, aPlus, chargementSuite, chargerPlus } = useListePaginee(
    (skip, limit) => listerCandidats({ recherche, skip, limit }),
    [recherche],
  )
  const navigate = useNavigate()
  const [presentation, setPresentation] = usePresentation('candidats')
  const [creation, setCreation] = useState(false)
  const selection = useSelection()
  const [message, setMessage] = useState(false)

  return (
    <>
      <div className="entete">
        <h1>Candidats</h1>
        <div className="actions">
          <ChoixPresentation valeur={presentation} onChange={setPresentation} />
          <button type="button" className="btn" onClick={() => setCreation(true)}>
            + Créer un candidat
          </button>
        </div>
      </div>

      <div className="filtres">
        <ChampRecherche key={vue.version} initial={vue.texte} id="recherche-candidat" libelle="Rechercher" placeholder="Nom, métier, ville…" onChange={setRecherche} />
      </div>
      <VuesEnregistrees
        liste="candidats"
        recherche={recherche}
        onAppliquer={(texte) => {
          setRecherche(texte)
          setVue((v) => ({ texte, version: v.version + 1 }))
        }}
      />

      {error && <ErrorBanner error={error} />}
      {loading && !candidats && <Squelette />}
      {candidats?.length === 0 && (
        <EtatVide
          texte={recherche.trim() ? 'Aucun candidat ne correspond à cette recherche.' : 'Aucun candidat. Créez-en un pour constituer le vivier.'}
          action={recherche.trim() ? undefined : { libelle: '+ Créer un candidat', onClick: () => setCreation(true) }}
        />
      )}

      {candidats && candidats.length > 0 && (
        <Tableau presentation={presentation}>
          <thead>
            <tr>
              <th className="col-selection">
                <input
                  type="checkbox"
                  aria-label="Tout sélectionner"
                  checked={candidats.every((x) => selection.ids.has(x.id_candidat))}
                  onChange={() => selection.basculerTout(candidats.map((x) => x.id_candidat))}
                />
              </th>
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
                <td className="col-selection">
                  <input
                    type="checkbox"
                    aria-label={`Sélectionner ${c.prenom} ${c.nom}`}
                    checked={selection.ids.has(c.id_candidat)}
                    onChange={() => selection.basculer(c.id_candidat)}
                  />
                </td>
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
        </Tableau>
      )}
      {candidats && candidats.length > 0 && (
        <ChargerPlus affiche={candidats.length} aPlus={aPlus} enCours={chargementSuite} onChargerPlus={chargerPlus} />
      )}

      <BarreSelection
        nombre={selection.ids.size}
        pluriel="candidat(s)"
        onVider={selection.vider}
        onExporter={() =>
          telecharger(
            'candidats.csv',
            enCsv([
              ['Nom', 'Prénom', 'Métier', 'Ville', 'Disponibilité', 'Email', 'Téléphone'],
              ...(candidats ?? [])
                .filter((c) => selection.ids.has(c.id_candidat))
                .map((c) => [c.nom, c.prenom, c.metier ?? c.titre_poste ?? '', c.localisation, c.statut_disponibilite, c.email, c.telephone ?? '']),
            ]),
          )
        }
        onMessage={() => setMessage(true)}
      />
      {message && (
        <NouveauMessageDialog
          destinataires={{ type: 'candidat', ids: [...selection.ids] }}
          onFermer={() => setMessage(false)}
          onTermine={() => navigate('/messages')}
        />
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
