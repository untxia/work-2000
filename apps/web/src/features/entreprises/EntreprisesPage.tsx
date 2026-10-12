import { useState, type FormEvent } from 'react'
import { creerEntreprise, listerEntreprises, modifierEntreprise, refuserProfils } from '../../api/entreprises'
import type { Entreprise } from '../../api/types'
import { ChampRecherche } from '../../components/ChampRecherche'
import { ChargerPlus } from '../../components/ChargerPlus'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useListePaginee } from '../../hooks/useListePaginee'
import { LIBELLES_CANAL } from '../../lib/libelles'
import { EntrepriseForm } from './EntrepriseForm'

function RefusDialog({ entreprise, onFermer, onRefuse }: { entreprise: Entreprise; onFermer: () => void; onRefuse: () => void }) {
  const [motif, setMotif] = useState('')
  const [erreur, setErreur] = useState<Error>()

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    try {
      await refuserProfils(entreprise.id_entreprise, motif.trim() || null)
      onRefuse()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <Modal titre={`Refuser les profils — ${entreprise.nom}`} onFermer={onFermer}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        <p>Tout envoi de profil vers cette entreprise sera bloqué tant que vous ne la réactivez pas.</p>
        <div className="champ">
          <label htmlFor="motif-refus">Motif (facultatif)</label>
          <input id="motif-refus" type="text" value={motif} onChange={(e) => setMotif(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="btn danger">
            Refuser les profils
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** Entreprises utilisatrices : créer, modifier, refuser ou réactiver la réception de profils. */
export function EntreprisesPage() {
  const [recherche, setRecherche] = useState('')
  const { elements: entreprises, error, loading, aPlus, chargementSuite, chargerPlus, reload } = useListePaginee(
    (skip, limit) => listerEntreprises({ recherche, skip, limit }),
    [recherche],
  )
  const [creation, setCreation] = useState(false)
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
        <button type="button" className="btn" onClick={() => setCreation(true)}>
          + Créer une entreprise
        </button>
      </div>

      <div className="filtres">
        <ChampRecherche id="recherche-entreprise" libelle="Rechercher" placeholder="Nom, secteur, ville…" onChange={setRecherche} />
      </div>

      {error && <ErrorBanner error={error} />}
      {erreurAction && <ErrorBanner error={erreurAction} />}
      {loading && !entreprises && <p className="muted">Chargement…</p>}
      {entreprises?.length === 0 && (
        <div className="card vide">
          {recherche.trim() ? 'Aucune entreprise ne correspond à cette recherche.' : 'Aucune entreprise. Créez-en une pour lui adresser des profils.'}
        </div>
      )}

      {entreprises && entreprises.length > 0 && (
        <table>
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
              <tr key={e.id_entreprise}>
                <td>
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
        </table>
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
