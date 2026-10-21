import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lien } from '../../components/Lien'
import { creerInterimaire, listerInterimaires } from '../../api/interimaires'
import type { InterimaireSaisie } from '../../api/types'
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
import { formatDate } from '../../lib/format'
import { LIBELLES_CANAL } from '../../lib/libelles'
import { InterimaireForm } from './InterimaireForm'

/** Liste des intérimaires. RIB et numéro de sécu n'y apparaissent jamais. */
export function InterimairesPage() {
  const [recherche, setRecherche] = useState('')
  // Appliquer une vue enregistrée remplace le texte du champ : `version` recrée le champ avec cette valeur.
  const [vue, setVue] = useState({ texte: '', version: 0 })
  const { elements: interimaires, error, loading, aPlus, chargementSuite, chargerPlus } = useListePaginee(
    (skip, limit) => listerInterimaires({ recherche, skip, limit }),
    [recherche],
  )
  const navigate = useNavigate()
  const [presentation, setPresentation] = usePresentation('interimaires')
  const [creation, setCreation] = useState(false)
  const selection = useSelection()
  const [message, setMessage] = useState(false)

  return (
    <>
      <div className="entete">
        <h1>Intérimaires</h1>
        <div className="actions">
          <ChoixPresentation valeur={presentation} onChange={setPresentation} />
          <button type="button" className="btn" onClick={() => setCreation(true)}>
            + Créer un intérimaire
          </button>
        </div>
      </div>

      <div className="filtres">
        <ChampRecherche key={vue.version} initial={vue.texte} id="recherche-interimaire" libelle="Rechercher" placeholder="Nom, ville…" onChange={setRecherche} />
      </div>
      <VuesEnregistrees
        liste="interimaires"
        recherche={recherche}
        onAppliquer={(texte) => {
          setRecherche(texte)
          setVue((v) => ({ texte, version: v.version + 1 }))
        }}
      />

      {error && <ErrorBanner error={error} />}
      {loading && !interimaires && <Squelette />}
      {interimaires?.length === 0 && (
        <EtatVide
          texte={recherche.trim() ? 'Aucun intérimaire ne correspond à cette recherche.' : 'Aucun intérimaire. Créez-en un pour constituer un dossier.'}
          action={recherche.trim() ? undefined : { libelle: '+ Créer un intérimaire', onClick: () => setCreation(true) }}
        />
      )}

      {interimaires && interimaires.length > 0 && (
        <Tableau presentation={presentation}>
          <thead>
            <tr>
              <th className="col-selection">
                <input
                  type="checkbox"
                  aria-label="Tout sélectionner"
                  checked={interimaires.every((x) => selection.ids.has(x.id_interimaire))}
                  onChange={() => selection.basculerTout(interimaires.map((x) => x.id_interimaire))}
                />
              </th>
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
              <tr key={i.id_interimaire} {...attributsCarte('interimaire', i.id_interimaire)}>
                <td className="col-selection">
                  <input
                    type="checkbox"
                    aria-label={`Sélectionner ${i.prenom} ${i.nom}`}
                    checked={selection.ids.has(i.id_interimaire)}
                    onChange={() => selection.basculer(i.id_interimaire)}
                  />
                </td>
                <td>
                  <div className="personne">
                    <Avatar nom={`${i.prenom} ${i.nom}`} cle={`interimaire:${i.id_interimaire}`} />
                    <Lien to={`/interimaires/${i.id_interimaire}`}>
                      {i.prenom} {i.nom}
                    </Lien>
                  </div>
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
        </Tableau>
      )}
      {interimaires && interimaires.length > 0 && (
        <ChargerPlus affiche={interimaires.length} aPlus={aPlus} enCours={chargementSuite} onChargerPlus={chargerPlus} />
      )}

      <BarreSelection
        nombre={selection.ids.size}
        pluriel="intérimaire(s)"
        onVider={selection.vider}
        onExporter={() =>
          telecharger(
            'interimaires.csv',
            enCsv([
              ['Nom', 'Prénom', 'Ville', 'Email', 'Téléphone', 'Consentement'],
              ...(interimaires ?? [])
                .filter((i) => selection.ids.has(i.id_interimaire))
                .map((i) => [i.nom, i.prenom, i.localisation ?? '', i.email, i.telephone ?? '', i.consentement_contact ? 'Oui' : 'Non']),
            ]),
          )
        }
        onMessage={() => setMessage(true)}
      />
      {message && (
        <NouveauMessageDialog
          destinataires={{ type: 'interimaire', ids: [...selection.ids] }}
          onFermer={() => setMessage(false)}
          onTermine={() => navigate('/messages')}
        />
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
