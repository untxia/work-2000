import { useState } from 'react'
import {
  accorderAcompte,
  listerAcomptes,
  listerMessagesRecus,
  refuserAcompte,
  traiterMessageRecu,
  type AcompteAgence,
} from '../../api/demandes'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { formatDateHeure } from '../../lib/format'

function Refus({ acompte, onFermer, onFait }: { acompte: AcompteAgence; onFermer: () => void; onFait: () => void }) {
  const [motif, setMotif] = useState('')
  const [erreur, setErreur] = useState<Error>()

  async function refuser() {
    setErreur(undefined)
    try {
      await refuserAcompte(acompte.id_demande, motif.trim())
      onFait()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <Modal titre={`Refuser l'acompte de ${acompte.interimaire_nom}`} onFermer={onFermer}>
      {erreur && <ErrorBanner error={erreur} />}
      <div className="champ">
        <label htmlFor="motif-acompte">Motif (la personne le verra)</label>
        <input id="motif-acompte" type="text" maxLength={200} value={motif} onChange={(e) => setMotif(e.target.value)} />
      </div>
      <div className="modal-actions">
        <button type="button" className="btn secondaire" onClick={onFermer}>
          Annuler
        </button>
        <button type="button" className="btn" disabled={motif.trim() === ''} onClick={refuser}>
          Refuser
        </button>
      </div>
    </Modal>
  )
}

/**
 * Demandes des intérimaires : acomptes (on décide, Vyra ne verse rien : le virement se fait par le moyen habituel)
 * et messages libres à l'agence.
 */
export function DemandesPage() {
  const acomptes = useAsync(() => listerAcomptes('en_attente'), [])
  const messages = useAsync(() => listerMessagesRecus(false), [])
  const [aRefuser, setARefuser] = useState<AcompteAgence>()
  const [erreur, setErreur] = useState<Error>()

  async function agir(action: () => Promise<unknown>, recharger: () => void) {
    setErreur(undefined)
    try {
      await action()
      recharger()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <>
      <div className="entete">
        <h1>Demandes des intérimaires</h1>
      </div>
      {erreur && <ErrorBanner error={erreur} />}

      <section className="card" aria-labelledby="titre-acomptes">
        <h2 id="titre-acomptes">Acomptes à traiter ({acomptes.data?.length ?? 0})</h2>
        <p className="small muted">Accorder un acompte note votre décision : le versement se fait en dehors de Vyra.</p>
        {acomptes.error && <ErrorBanner error={acomptes.error} />}
        {acomptes.data?.length === 0 && <p className="muted">Aucune demande en attente.</p>}
        <ul className="liste-simple">
          {acomptes.data?.map((a) => (
            <li key={a.id_demande}>
              <b>{a.interimaire_nom}</b> · {a.montant_euros} € · {formatDateHeure(a.demande_le)}{' '}
              <button type="button" className="btn petit" onClick={() => agir(() => accorderAcompte(a.id_demande), acomptes.reload)}>
                Accorder
              </button>{' '}
              <button type="button" className="btn secondaire petit" onClick={() => setARefuser(a)}>
                Refuser
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-labelledby="titre-messages-recus">
        <h2 id="titre-messages-recus">Messages reçus ({messages.data?.length ?? 0})</h2>
        {messages.error && <ErrorBanner error={messages.error} />}
        {messages.data?.length === 0 && <p className="muted">Aucun message à traiter.</p>}
        <ul className="liste-simple">
          {messages.data?.map((m) => (
            <li key={m.id_message}>
              <b>{m.interimaire_nom}</b> · <span className="small muted">{formatDateHeure(m.envoye_le)}</span>
              <div>{m.contenu}</div>
              <button type="button" className="btn secondaire petit" onClick={() => agir(() => traiterMessageRecu(m.id_message), messages.reload)}>
                Marquer comme traité
              </button>
            </li>
          ))}
        </ul>
      </section>

      {aRefuser && (
        <Refus
          acompte={aRefuser}
          onFermer={() => setARefuser(undefined)}
          onFait={() => {
            setARefuser(undefined)
            acomptes.reload()
          }}
        />
      )}
    </>
  )
}
