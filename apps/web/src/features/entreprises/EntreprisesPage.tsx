import { useState } from 'react'
import { creerEntreprise, listerEntreprises, modifierEntreprise } from '../../api/entreprises'
import type { Entreprise } from '../../api/types'
import { couleurTheme } from '../../lib/couleurs'
import { attributsCarte } from '../apercu/carte'
import { ChampRecherche } from '../../components/ChampRecherche'
import { ChoixPresentation } from '../../components/ChoixPresentation'
import { VuesEnregistrees } from '../../components/VuesEnregistrees'
import { ChargerPlus } from '../../components/ChargerPlus'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Tableau } from '../../components/Tableau'
import { Squelette } from '../../components/Squelette'
import { useListePaginee } from '../../hooks/useListePaginee'
import { usePresentation } from '../../hooks/usePresentation'
import { LIBELLES_CANAL } from '../../lib/libelles'
import { EntrepriseForm } from './EntrepriseForm'
import { RefusDialog } from './RefusDialog'

/** Entreprises utilisatrices : créer, modifier, refuser ou réactiver la réception de profils. */
export function EntreprisesPage() {
  const [recherche, setRecherche] = useState('')
  // Appliquer une vue enregistrée remplace le texte du champ : `version` recrée le champ avec cette valeur.
  const [vue, setVue] = useState({ texte: '', version: 0 })
  const { elements: entreprises, error, loading, aPlus, chargementSuite, chargerPlus, reload } = useListePaginee(
    (skip, limit) => listerEntreprises({ recherche, skip, limit }),
    [recherche],
  )
  const [creation, setCreation] = useState(false)
  const [presentation, setPresentation] = usePresentation('entreprises')
  const [edition, setEdition] = useState<Entreprise>()
  const [refus, setRefus] = useState<Entreprise>()
  const [erreurAction, setErreurAction] = useState<Error>()

  async function reactiver(e: Entreprise) {
    setErreurAction(undefined)
    try {
      await modifierEntreprise(e.id_entreprise, { accepte_profils: true })
      reload()
    } catch (err) {
      setErreurAction(err as Error)
    }
  }

  return (
    <>
      <div className="entete">
        <h1>Entreprises utilisatrices</h1>
        <div className="actions">
          <ChoixPresentation valeur={presentation} onChange={setPresentation} />
          <button type="button" className="btn" onClick={() => setCreation(true)}>
            + Créer une entreprise
          </button>
        </div>
      </div>

      <div className="filtres">
        <ChampRecherche key={vue.version} initial={vue.texte} id="recherche-entreprise" libelle="Rechercher" placeholder="Nom, secteur, ville…" onChange={setRecherche} />
      </div>
      <VuesEnregistrees
        liste="entreprises"
        recherche={recherche}
        onAppliquer={(texte) => {
          setRecherche(texte)
          setVue((v) => ({ texte, version: v.version + 1 }))
        }}
      />

      {error && <ErrorBanner error={error} />}
      {erreurAction && <ErrorBanner error={erreurAction} />}
      {loading && !entreprises && <Squelette />}
      {entreprises?.length === 0 && (
        <div className="card vide">
          {recherche.trim() ? 'Aucune entreprise ne correspond à cette recherche.' : 'Aucune entreprise. Créez-en une pour lui adresser des profils.'}
        </div>
      )}

      {entreprises && entreprises.length > 0 && (
        <Tableau presentation={presentation}>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Secteur</th>
              <th>Contact</th>
              <th>Canal habituel</th>
              <th>Profils</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {entreprises.map((e) => (
              <tr key={e.id_entreprise} {...attributsCarte('entreprise', e.id_entreprise)}>
                <td>
                  <span className="pastille-societe" style={{ background: couleurTheme(e.secteur) }} aria-hidden="true" />
                  <b>{e.nom}</b>
                  {e.localisation && <div className="small muted">{e.localisation}</div>}
                </td>
                <td>{e.secteur ?? '—'}</td>
                <td>{e.email_contact}</td>
                <td>{e.canal_prefere ? LIBELLES_CANAL[e.canal_prefere] : '—'}</td>
                <td>
                  {e.accepte_profils ? (
                    <span className="badge ok">✔ Acceptés</span>
                  ) : (
                    <>
                      <span className="badge ko">✖ Refusés</span>
                      {e.motif_refus && <div className="small muted">Motif : {e.motif_refus}</div>}
                    </>
                  )}
                </td>
                <td>
                  <button type="button" className="btn secondaire petit" onClick={() => setEdition(e)}>
                    Modifier
                  </button>{' '}
                  {e.accepte_profils ? (
                    <button type="button" className="btn secondaire petit" onClick={() => setRefus(e)}>
                      Refuser les profils
                    </button>
                  ) : (
                    <button type="button" className="btn secondaire petit" onClick={() => reactiver(e)}>
                      Réactiver
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Tableau>
      )}
      {entreprises && entreprises.length > 0 && (
        <ChargerPlus affiche={entreprises.length} aPlus={aPlus} enCours={chargementSuite} onChargerPlus={chargerPlus} />
      )}

      {creation && (
        <EntrepriseForm
          onAnnuler={() => setCreation(false)}
          onValider={async (saisie) => {
            await creerEntreprise(saisie)
            setCreation(false)
            reload()
          }}
        />
      )}
      {edition && (
        <EntrepriseForm
          initial={edition}
          onAnnuler={() => setEdition(undefined)}
          onValider={async (saisie) => {
            await modifierEntreprise(edition.id_entreprise, saisie)
            setEdition(undefined)
            reload()
          }}
        />
      )}
      {refus && (
        <RefusDialog
          entreprise={refus}
          onFermer={() => setRefus(undefined)}
          onRefuse={() => {
            setRefus(undefined)
            reload()
          }}
        />
      )}
    </>
  )
}
