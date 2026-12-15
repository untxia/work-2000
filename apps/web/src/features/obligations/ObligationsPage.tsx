import { useState, type FormEvent } from 'react'
import { ContratDialog } from './ContratDialog'
import { Lien } from '../../components/Lien'
import {
  listerObligations,
  transmettreObligation,
  validerObligation,
  validerObligations,
  type DelaiObligation,
  type Obligation,
  type StatutObligation,
} from '../../api/obligations'
import { BarreToutCocher } from '../../components/BarreToutCocher'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { useSelection } from '../../hooks/useSelection'
import { formatDateHeure } from '../../lib/format'

const STATUTS: { valeur: StatutObligation | ''; libelle: string }[] = [
  { valeur: '', libelle: 'Toutes' },
  { valeur: 'a_faire', libelle: 'À valider' },
  { valeur: 'valide', libelle: 'Validées, à transmettre' },
  { valeur: 'transmis', libelle: 'Transmises' },
  { valeur: 'annule', libelle: 'Annulées' },
]

const LIBELLES_DELAI: Record<DelaiObligation, { classe: string; icone: string; libelle: string }> = {
  en_retard: { classe: 'ko', icone: '✖', libelle: 'En retard' },
  bientot: { classe: 'warn', icone: '⚠', libelle: 'Bientôt' },
  dans_les_delais: { classe: 'ok', icone: '✔', libelle: 'Dans les délais' },
  traite: { classe: 'neutre', icone: '○', libelle: 'Traitée' },
}

function Transmission({ obligation, onFermer, onFait }: { obligation: Obligation; onFermer: () => void; onFait: () => void }) {
  const [reference, setReference] = useState('')
  const [erreur, setErreur] = useState<Error>()

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    try {
      await transmettreObligation(obligation.id_obligation, reference.trim() || null)
      onFait()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <Modal titre={`Transmission — ${obligation.libelle}`} onFermer={onFermer}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        <p>
          {obligation.interimaire_nom} · {obligation.mission_metier} chez {obligation.entreprise_nom}
        </p>
        <p className="small muted">
          Indiquez que le document est parti. L'application ne l'envoie pas : transmettez-le d'abord par le moyen
          habituel.
        </p>
        <div className="champ">
          <label htmlFor="reference">Référence (accusé de réception, numéro de contrat) — facultatif</label>
          <input id="reference" type="text" value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="btn">
            Marquer comme transmis
          </button>
        </div>
      </form>
    </Modal>
  )
}

/**
 * Échéances légales : DPAE et contrats de chaque affectation validée, en liste (une ligne par formalité).
 * On coche les formalités à valider, ou « Tout cocher », puis « Valider la sélection » : une seule confirmation
 * pour tout. L'application suit l'échéance et la validation ; elle ne génère ni ne transmet les documents.
 */
export function ObligationsPage() {
  const [filtre, setFiltre] = useState<StatutObligation | ''>('a_faire')
  const { data, error, loading, reload } = useAsync(() => listerObligations(filtre === '' ? undefined : filtre), [filtre])
  const [aTransmettre, setATransmettre] = useState<Obligation>()
  const [contratPour, setContratPour] = useState<Obligation>()
  const [info, setInfo] = useState<string>()
  const [erreurAction, setErreurAction] = useState<Error>()
  const selection = useSelection()
  const [confirmation, setConfirmation] = useState(false)
  const [refusees, setRefusees] = useState<string[]>([])

  // Seules les formalités « à valider » se cochent : les autres sont déjà passées ou attendent leur transmission.
  const validables = (data ?? []).filter((o) => o.statut === 'a_faire')
  const cochees = validables.filter((o) => selection.ids.has(o.id_obligation))
  const toutCoche = validables.length > 0 && cochees.length === validables.length

  async function validerSelection() {
    setConfirmation(false)
    setErreurAction(undefined)
    setInfo(undefined)
    try {
      const { validees, refusees: refus } = await validerObligations(cochees.map((o) => o.id_obligation))
      const nom = (id: number) => data?.find((o) => o.id_obligation === id)
      setInfo(
        `${validees.length} formalité${validees.length > 1 ? 's' : ''} validée${validees.length > 1 ? 's' : ''}. Transmettez les documents, puis marquez-les comme transmis.`,
      )
      setRefusees(refus.map((r) => `${nom(r.id_obligation)?.libelle ?? 'Formalité'} de ${nom(r.id_obligation)?.interimaire_nom ?? '?'} : ${r.raison}`))
      selection.vider()
      reload()
    } catch (e) {
      setErreurAction(e as Error)
    }
  }

  async function valider(o: Obligation) {
    setErreurAction(undefined)
    setInfo(undefined)
    setRefusees([])
    try {
      await validerObligation(o.id_obligation)
      setInfo(`${o.libelle} de ${o.interimaire_nom} validé(e). Transmettez le document, puis marquez-le comme transmis.`)
      reload()
    } catch (e) {
      setErreurAction(e as Error)
    }
  }

  return (
    <>
      <div className="entete">
        <h1>Échéances légales</h1>
      </div>
      <p className="muted">
        DPAE et contrats se créent à la validation d'une affectation. Les délais affichés sont des repères à faire
        confirmer par votre service juridique : jours fériés non pris en compte.
      </p>

      <div className="filtres">
        <div className="champ">
          <label htmlFor="filtre-obligation">Afficher</label>
          <select
            id="filtre-obligation"
            value={filtre}
            onChange={(e) => {
              setFiltre(e.target.value as StatutObligation | '')
              selection.vider()
            }}
          >
            {STATUTS.map((s) => (
              <option key={s.valeur} value={s.valeur}>
                {s.libelle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <ErrorBanner error={error} />}
      {erreurAction && <ErrorBanner error={erreurAction} />}
      {info && <div className="info">{info}</div>}
      {refusees.length > 0 && (
        <div className="alerte" role="alert">
          <span aria-hidden="true">⚠</span>
          <div>
            <div>{refusees.length} formalité{refusees.length > 1 ? 's' : ''} n'{refusees.length > 1 ? 'ont' : 'a'} pas pu être validée{refusees.length > 1 ? 's' : ''} :</div>
            <ul className="liste-simple">
              {refusees.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {loading && !data && <p className="muted">Chargement…</p>}
      {data?.length === 0 && <div className="card vide">Aucune échéance pour ce filtre.</div>}

      <BarreToutCocher
        total={validables.length}
        cochees={cochees.length}
        toutCoche={toutCoche}
        onToutCocher={() => selection.basculerTout(validables.map((o) => o.id_obligation))}
        onValider={() => setConfirmation(true)}
        libelle="plusieurs formalités"
      />

      {data && data.length > 0 && (
        <div className="zone-liste">
        <table className="defilante liste-dense">
          <thead>
            <tr>
              <th className="col-selection">
                <span className="sr-only">Sélection</span>
              </th>
              <th>Formalité</th>
              <th>Intérimaire</th>
              <th>Mission</th>
              <th>Échéance</th>
              <th>Délai</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((o) => {
              const d = LIBELLES_DELAI[o.delai]
              return (
                <tr key={o.id_obligation} className={selection.ids.has(o.id_obligation) ? 'cochee' : undefined}>
                  <td className="col-selection">
                    {o.statut === 'a_faire' && (
                      <input
                        type="checkbox"
                        aria-label={`Sélectionner ${o.libelle} de ${o.interimaire_nom}`}
                        checked={selection.ids.has(o.id_obligation)}
                        onChange={() => selection.basculer(o.id_obligation)}
                      />
                    )}
                  </td>
                  <td>
                    <b>{o.libelle}</b>
                    {o.derniere_minute && o.statut !== 'transmis' && o.statut !== 'annule' && (
                      <span className="badge warn" style={{ marginLeft: 8 }}>
                        ⚠ Dernière minute
                      </span>
                    )}
                    <div className="small muted">{o.description}</div>
                    {o.reference && <div className="small mono">Réf. {o.reference}</div>}
                  </td>
                  <td>{o.interimaire_nom}</td>
                  <td>
                    <Lien to={`/missions/${o.id_mission}`}>{o.mission_metier}</Lien>
                    <div className="small muted">{o.entreprise_nom}</div>
                  </td>
                  <td>{formatDateHeure(o.echeance)}</td>
                  <td>
                    <span className={`badge ${d.classe}`}>
                      <span aria-hidden="true">{d.icone}</span>
                      {d.libelle}
                    </span>
                  </td>
                  <td>
                    {o.statut === 'a_faire' && (
                      <button type="button" className="btn petit" onClick={() => valider(o)}>
                        Valider
                      </button>
                    )}
                    {o.statut === 'valide' && (
                      <button type="button" className="btn secondaire petit" onClick={() => setATransmettre(o)}>
                        Marquer comme transmis
                      </button>
                    )}
                    {o.type_obligation === 'contrat_mission' && o.statut !== 'a_faire' && o.statut !== 'annule' && (
                      <div>
                        {o.contrat_statut === 'signe' && (
                          <span className="badge ok">
                            <span aria-hidden="true">✔</span> Contrat signé
                          </span>
                        )}
                        {o.contrat_statut === 'a_signer' && (
                          <span className="badge warn">
                            <span aria-hidden="true">⚠</span> Contrat à signer
                          </span>
                        )}
                        {(o.contrat_statut === null || o.contrat_statut === 'annule') && o.statut === 'valide' && (
                          <button type="button" className="btn secondaire petit" onClick={() => setContratPour(o)}>
                            Générer le contrat
                          </button>
                        )}
                      </div>
                    )}
                    {o.statut === 'transmis' && o.transmis_le && (
                      <span className="small muted">Transmis le {formatDateHeure(o.transmis_le)}</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
      )}

      {confirmation && (
        <ConfirmDialog
          titre="Valider les formalités cochées ?"
          message={`Vous confirmez avoir vérifié ${cochees.length} formalité${cochees.length > 1 ? 's' : ''} (DPAE, contrats) : elles seront marquées « validées » à votre nom. Les documents ne sont pas envoyés par Vyra : transmettez-les ensuite.`}
          libelleConfirmer={`Valider ${cochees.length} formalité${cochees.length > 1 ? 's' : ''}`}
          onConfirmer={validerSelection}
          onAnnuler={() => setConfirmation(false)}
        />
      )}

      {contratPour && (
        <ContratDialog
          obligation={contratPour}
          onFermer={() => setContratPour(undefined)}
          onGenere={reload}
        />
      )}

      {aTransmettre && (
        <Transmission
          obligation={aTransmettre}
          onFermer={() => setATransmettre(undefined)}
          onFait={() => {
            setATransmettre(undefined)
            reload()
          }}
        />
      )}
    </>
  )
}
