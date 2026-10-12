import { useState, type FormEvent } from 'react'
import { ajouterDocument, dossierInterimaire, listerDocuments, retirerDocument } from '../../api/interimaires'
import type { TypeDocument } from '../../api/types'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatDate } from '../../lib/format'
import { LIBELLES_DOCUMENT, LIBELLES_DONNEE, TYPES_DOCUMENT } from '../../lib/libelles'

/** Complétude du dossier : données et pièces manquantes ou expirées, et pièces reçues. */
export function DossierInterimaire({ idInterimaire, onChange }: { idInterimaire: number; onChange: () => void }) {
  const dossier = useAsync(() => dossierInterimaire(idInterimaire), [idInterimaire])
  const documents = useAsync(() => listerDocuments(idInterimaire), [idInterimaire])
  const [type, setType] = useState<TypeDocument>('piece_identite')
  const [expiration, setExpiration] = useState('')
  const [erreur, setErreur] = useState<Error>()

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
                <td>{LIBELLES_DOCUMENT[doc.type_document]}</td>
                <td>{formatDate(doc.date_reception)}</td>
                <td>{doc.date_expiration ? formatDate(doc.date_expiration) : '—'}</td>
                <td>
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
      <p className="small muted">Seules les informations de la pièce sont conservées, pas le fichier.</p>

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
