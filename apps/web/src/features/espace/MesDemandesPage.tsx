import { useState, type FormEvent } from 'react'
import { demanderUnAcompte, ecrireALAgence, mesAcomptes, mesMessagesALAgence, type StatutAcompte } from '../../api/moi'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatDateHeure } from '../../lib/format'

export const ETATS_ACOMPTE: Record<StatutAcompte, { classe: string; icone: string; libelle: string }> = {
  en_attente: { classe: 'warn', icone: '○', libelle: 'En attente' },
  accordee: { classe: 'ok', icone: '✔', libelle: 'Accordé' },
  refusee: { classe: 'ko', icone: '✖', libelle: 'Refusé' },
}

/** Mes demandes à l'agence : un acompte (décision seulement, le virement se fait hors de Vyra) ou un message libre. */
export function MesDemandesPage() {
  const acomptes = useAsync(mesAcomptes, [])
  const messages = useAsync(mesMessagesALAgence, [])
  const [montant, setMontant] = useState('')
  const [texte, setTexte] = useState('')
  const [erreur, setErreur] = useState<Error>()

  async function envoyer(e: FormEvent, action: () => Promise<unknown>, apres: () => void) {
    e.preventDefault()
    setErreur(undefined)
    try {
      await action()
      apres()
    } catch (err) {
      setErreur(err as Error)
    }
  }

  return (
    <>
      <div className="entete">
        <h1>Mes demandes</h1>
      </div>
      {erreur && <ErrorBanner error={erreur} />}

      <section className="card" aria-labelledby="titre-acompte">
        <h2 id="titre-acompte">Demander un acompte</h2>
        <form
          onSubmit={(e) =>
            envoyer(e, () => demanderUnAcompte(Number(montant)), () => {
              setMontant('')
              acomptes.reload()
            })
          }
        >
          <div className="champ">
            <label htmlFor="acompte-montant">Montant en euros</label>
            <input id="acompte-montant" type="number" min={1} step={1} required value={montant} onChange={(e) => setMontant(e.target.value)} />
          </div>
          <button type="submit" className="btn">
            Envoyer ma demande
          </button>
        </form>
        <ul className="liste-simple">
          {acomptes.data?.map((a) => {
            const etat = ETATS_ACOMPTE[a.statut]
            return (
              <li key={a.id_demande}>
                {a.montant_euros} € · {formatDateHeure(a.demande_le)}{' '}
                <span className={`badge ${etat.classe}`}>
                  <span aria-hidden="true">{etat.icone}</span> {etat.libelle}
                </span>
                {a.motif_refus && <div className="small muted">Motif : {a.motif_refus}</div>}
              </li>
            )
          })}
        </ul>
      </section>

      <section className="card" aria-labelledby="titre-message">
        <h2 id="titre-message">Écrire à mon agence</h2>
        <form
          onSubmit={(e) =>
            envoyer(e, () => ecrireALAgence(texte.trim()), () => {
              setTexte('')
              messages.reload()
            })
          }
        >
          <div className="champ">
            <label htmlFor="message-agence">Votre message</label>
            <textarea id="message-agence" rows={4} maxLength={1000} required value={texte} onChange={(e) => setTexte(e.target.value)} />
          </div>
          <button type="submit" className="btn" disabled={texte.trim() === ''}>
            Envoyer
          </button>
        </form>
        <ul className="liste-simple">
          {messages.data?.map((m) => (
            <li key={m.id_message}>
              <span className="small muted">{formatDateHeure(m.envoye_le)}</span> {m.contenu}{' '}
              <span className={m.traite_le ? 'badge ok' : 'badge warn'}>
                <span aria-hidden="true">{m.traite_le ? '✔' : '○'}</span> {m.traite_le ? 'Lu par l’agence' : 'Envoyé'}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
