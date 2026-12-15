import { useState } from 'react'
import {
  demanderUnCodeDeSignature,
  mesContrats,
  monCoffre,
  monContrat,
  signerMonContrat,
  telechargerDuCoffre,
  telechargerMonContrat,
  type MonContrat,
  type MonContratDetail,
} from '../../api/moi'
import { ErrorBanner } from '../../components/ErrorBanner'
import { EtatVide } from '../../components/EtatVide'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { formatDate, formatPeriode } from '../../lib/format'

function SignatureDialog({ contrat, onFermer, onSigne }: { contrat: MonContrat; onFermer: () => void; onSigne: () => void }) {
  const detail = useAsync(() => monContrat(contrat.id_contrat), [contrat.id_contrat])
  const [codeEnvoye, setCodeEnvoye] = useState(false)
  const [code, setCode] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<Error>()

  async function agir(action: () => Promise<unknown>, apres?: () => void) {
    setEnCours(true)
    setErreur(undefined)
    try {
      await action()
      apres?.()
    } catch (e) {
      setErreur(e as Error)
    } finally {
      setEnCours(false)
    }
  }

  const texte: MonContratDetail | undefined = detail.data
  return (
    <Modal titre="Mon contrat de mission" onFermer={onFermer}>
      {erreur && <ErrorBanner error={erreur} />}
      {detail.error && <ErrorBanner error={detail.error} />}
      {texte && <pre className="contrat-texte">{texte.contenu}</pre>}
      <p className="small muted">
        Pour signer, nous envoyons un code à 6 chiffres à votre adresse mail. C'est une signature électronique simple.
      </p>
      {!codeEnvoye ? (
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Fermer
          </button>
          <button type="button" className="btn" disabled={enCours} onClick={() => agir(() => demanderUnCodeDeSignature(contrat.id_contrat), () => setCodeEnvoye(true))}>
            Recevoir mon code par mail
          </button>
        </div>
      ) : (
        <>
          <div className="champ">
            <label htmlFor="code-signature">Code reçu par mail</label>
            <input id="code-signature" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn secondaire" disabled={enCours} onClick={() => agir(() => demanderUnCodeDeSignature(contrat.id_contrat))}>
              Renvoyer le code
            </button>
            <button type="button" className="btn" disabled={enCours || code.length !== 6} onClick={() => agir(() => signerMonContrat(contrat.id_contrat, code), onSigne)}>
              Signer le contrat
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}

/** Mes documents : contrats à signer ou signés, et coffre-fort (bulletins de paie et autres pièces déposées par l'agence). */
export function MesDocumentsPage() {
  const contrats = useAsync(mesContrats, [])
  const coffre = useAsync(monCoffre, [])
  const [aSigner, setASigner] = useState<MonContrat>()
  const [erreur, setErreur] = useState<Error>()

  async function telecharger(action: () => Promise<void>) {
    setErreur(undefined)
    try {
      await action()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <>
      <div className="entete">
        <h1>Mes documents</h1>
      </div>
      {erreur && <ErrorBanner error={erreur} />}

      <section aria-labelledby="titre-contrats">
        <h2 id="titre-contrats">Mes contrats</h2>
        {contrats.error && <ErrorBanner error={contrats.error} />}
        {contrats.data?.length === 0 && <EtatVide texte="Aucun contrat pour le moment." />}
        <ul className="liste-absences">
          {contrats.data?.map((c) => (
            <li key={c.id_contrat}>
              <div>
                <b>
                  {c.metier} · {c.entreprise}
                </b>
                <div className="small muted">{formatPeriode(c.debut, c.fin)}</div>
                {c.statut === 'signe' && c.signe_le ? (
                  <span className="badge ok">
                    <span aria-hidden="true">✔</span> Signé le {formatDate(c.signe_le)}
                  </span>
                ) : (
                  <span className="badge warn">
                    <span aria-hidden="true">⚠</span> À signer
                  </span>
                )}
              </div>
              <div className="actions">
                {c.statut === 'a_signer' && (
                  <button type="button" className="btn petit" onClick={() => setASigner(c)}>
                    Lire et signer
                  </button>
                )}
                <button type="button" className="btn secondaire petit" onClick={() => telecharger(() => telechargerMonContrat(c.id_contrat))}>
                  Télécharger
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titre-coffre">
        <h2 id="titre-coffre">Mon coffre-fort</h2>
        {coffre.error && <ErrorBanner error={coffre.error} />}
        {coffre.data?.length === 0 && <EtatVide texte="Aucun document dans votre coffre-fort." />}
        <ul className="liste-absences">
          {coffre.data?.map((d) => (
            <li key={d.id_document}>
              <div>
                <b>{d.libelle}</b>
                <div className="small muted">
                  {d.categorie === 'bulletin_paie' ? 'Bulletin de paie' : 'Document'} · déposé le {formatDate(d.depose_le)}
                </div>
              </div>
              <button type="button" className="btn secondaire petit" onClick={() => telecharger(() => telechargerDuCoffre(d.id_document, d.nom_fichier))}>
                Télécharger
              </button>
            </li>
          ))}
        </ul>
      </section>

      {aSigner && (
        <SignatureDialog
          contrat={aSigner}
          onFermer={() => setASigner(undefined)}
          onSigne={() => {
            setASigner(undefined)
            contrats.reload()
          }}
        />
      )}
    </>
  )
}
