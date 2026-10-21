import { useState, type FormEvent } from 'react'
import {
  ajouterDocument,
  dossierInterimaire,
  listerDocuments,
  retirerDocument,
  telechargerDocument,
  verifierDocument,
} from '../../api/interimaires'
import type { DocumentInterimaire, TypeDocument } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { formatDate } from '../../lib/format'
import { LIBELLES_DOCUMENT, LIBELLES_DONNEE, TYPES_DOCUMENT } from '../../lib/libelles'

/** État de contrôle d'une pièce, en toutes lettres. */
function EtatVerification({ doc }: { doc: DocumentInterimaire }) {
  if (doc.verification === 'a_verifier') return <span className="badge warn">○ À vérifier</span>
  if (doc.verification === 'refuse') return <span className="badge ko">✖ Refusée</span>
  return <span className="badge ok">✔ Validée</span>
}

/** Refus d'une pièce : la raison est obligatoire, la personne la lit dans son espace pour redéposer. */
function RefusDialog({
  document,
  onFermer,
  onRefuser,
}: {
  document: DocumentInterimaire
  onFermer: () => void
  onRefuser: (raison: string) => void
}) {
  const [raison, setRaison] = useState('')
  return (
    <Modal titre={`Refuser : ${LIBELLES_DOCUMENT[document.type_document]}`} onFermer={onFermer}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onRefuser(raison.trim())
        }}
      >
        <div className="champ">
          <label htmlFor="raison-refus">Pourquoi ? (la personne le lira)</label>
          <input id="raison-refus" type="text" required maxLength={200} value={raison} onChange={(e) => setRaison(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="btn danger" disabled={raison.trim() === ''}>
            Refuser la pièce
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** Complétude du dossier : données et pièces manquantes ou expirées, pièces reçues, et contrôle des pièces déposées. */
export function DossierInterimaire({ idInterimaire, onChange }: { idInterimaire: number; onChange: () => void }) {
  const dossier = useAsync(() => dossierInterimaire(idInterimaire), [idInterimaire])
  const documents = useAsync(() => listerDocuments(idInterimaire), [idInterimaire])
  const [type, setType] = useState<TypeDocument>('piece_identite')
  const [expiration, setExpiration] = useState('')
  const [erreur, setErreur] = useState<Error>()
  const [aRefuser, setARefuser] = useState<DocumentInterimaire>()

  async function agir(action: () => Promise<unknown>) {
    setErreur(undefined)
    try {
      await action()
      documents.reload()
      dossier.reload()
      onChange()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  const ajouter = (e: FormEvent) => {
    e.preventDefault()
    return agir(() => ajouterDocument(idInterimaire, type, expiration === '' ? null : `${expiration}T00:00:00`))
  }

  const d = dossier.data
  return (
    <section className="card" aria-labelledby="titre-dossier">
      <h2 id="titre-dossier">Dossier</h2>
      {dossier.error && <ErrorBanner error={dossier.error} />}
      {documents.error && <ErrorBanner error={documents.error} />}
      {erreur && <ErrorBanner error={erreur} />}

      {d &&
        (d.complet ? (
          <p>
            <span className="badge ok">✔ Dossier complet</span>
          </p>
        ) : (
          <ul className="verifs">
            {d.donnees_manquantes.map((n) => (
              <li key={n} className="ko">
                <span aria-hidden="true">✖</span> Donnée manquante : {LIBELLES_DONNEE[n] ?? n}
              </li>
            ))}
            {d.documents_manquants.map((t) => (
              <li key={t} className="ko">
                <span aria-hidden="true">✖</span> Pièce manquante : {LIBELLES_DOCUMENT[t]}
              </li>
            ))}
            {d.documents_a_verifier.map((t) => (
              <li key={`v${t}`} className="warn">
                <span aria-hidden="true">○</span> Pièce à vérifier : {LIBELLES_DOCUMENT[t]}
              </li>
            ))}
            {d.documents_refuses.map((t) => (
              <li key={`r${t}`} className="ko">
                <span aria-hidden="true">✖</span> Pièce refusée, à redéposer : {LIBELLES_DOCUMENT[t]}
              </li>
            ))}
            {d.documents_expires.map((t) => (
              <li key={t} className="ko">
                <span aria-hidden="true">⚠</span> Pièce expirée : {LIBELLES_DOCUMENT[t]}
              </li>
            ))}
          </ul>
        ))}

      {documents.data && documents.data.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Pièce</th>
              <th>Reçue le</th>
              <th>Expire le</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {documents.data.map((doc) => (
              <tr key={doc.id_document}>
                <td>
                  {LIBELLES_DOCUMENT[doc.type_document]}
                  <div className="small">
                    <EtatVerification doc={doc} />
                  </div>
                  {doc.verification === 'refuse' && doc.commentaire && <div className="small muted">Raison : {doc.commentaire}</div>}
                </td>
                <td>{formatDate(doc.date_reception)}</td>
                <td>{doc.date_expiration ? formatDate(doc.date_expiration) : '—'}</td>
                <td className="actions-ligne">
                  {doc.nom_fichier && (
                    <button
                      type="button"
                      className="btn secondaire petit"
                      onClick={() => agir(() => telechargerDocument(idInterimaire, doc.id_document, doc.nom_fichier ?? 'piece'))}
                    >
                      Ouvrir {doc.nom_fichier}
                    </button>
                  )}
                  {doc.verification === 'a_verifier' && (
                    <>
                      <button
                        type="button"
                        className="btn petit"
                        onClick={() => agir(() => verifierDocument(idInterimaire, doc.id_document, 'verifie'))}
                      >
                        Valider
                      </button>
                      <button type="button" className="btn secondaire petit" onClick={() => setARefuser(doc)}>
                        Refuser…
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="btn secondaire petit"
                    onClick={() => agir(() => retirerDocument(idInterimaire, doc.id_document))}
                  >
                    Retirer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="small muted">
        Les fichiers déposés par la personne sont conservés chiffrés ; une pièce notée à la main n'a pas de fichier.
      </p>
      {aRefuser && (
        <RefusDialog
          document={aRefuser}
          onFermer={() => setARefuser(undefined)}
          onRefuser={(raison) => {
            setARefuser(undefined)
            return agir(() => verifierDocument(idInterimaire, aRefuser.id_document, 'refuse', raison))
          }}
        />
      )}

      <form onSubmit={ajouter} className="filtres">
        <div className="champ">
          <label htmlFor="type-document">Pièce reçue</label>
          <select id="type-document" value={type} onChange={(e) => setType(e.target.value as TypeDocument)}>
            {TYPES_DOCUMENT.map((t) => (
              <option key={t} value={t}>
                {LIBELLES_DOCUMENT[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="champ">
          <label htmlFor="expiration">Expire le (facultatif)</label>
          <input id="expiration" type="date" value={expiration} onChange={(e) => setExpiration(e.target.value)} />
        </div>
        <button type="submit" className="btn secondaire">
          Enregistrer la pièce
        </button>
      </form>
    </section>
  )
}
