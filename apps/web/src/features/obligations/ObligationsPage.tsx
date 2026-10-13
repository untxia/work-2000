import { useState, type FormEvent } from 'react'
import { Lien } from '../../components/Lien'
import {
  listerObligations,
  transmettreObligation,
  validerObligation,
  type DelaiObligation,
  type Obligation,
  type StatutObligation,
} from '../../api/obligations'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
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
 * Échéances légales : DPAE et contrats de chaque affectation validée.
 * L'application suit l'échéance et la validation ; elle ne génère ni ne transmet les documents.
 */
export function ObligationsPage() {
  const [filtre, setFiltre] = useState<StatutObligation | ''>('a_faire')
  const { data, error, loading, reload } = useAsync(() => listerObligations(filtre === '' ? undefined : filtre), [filtre])
  const [aTransmettre, setATransmettre] = useState<Obligation>()
  const [info, setInfo] = useState<string>()
  const [erreurAction, setErreurAction] = useState<Error>()

  async function valider(o: Obligation) {
    setErreurAction(undefined)
    setInfo(undefined)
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
            onChange={(e) => setFiltre(e.target.value as StatutObligation | '')}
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
      {loading && !data && <p className="muted">Chargement…</p>}
      {data?.length === 0 && <div className="card vide">Aucune échéance pour ce filtre.</div>}

      {data && data.length > 0 && (
        <table>
          <thead>
            <tr>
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
                <tr key={o.id_obligation}>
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
                    {o.statut === 'transmis' && o.transmis_le && (
                      <span className="small muted">Transmis le {formatDateHeure(o.transmis_le)}</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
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
