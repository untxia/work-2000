import { useState, type ChangeEvent, type FormEvent } from 'react'
import {
  deposerDansLeCoffre,
  listerCoffre,
  retirerDuCoffre,
  telechargerDuCoffreAgence,
  type CategorieCoffre,
  type DocumentCoffre,
} from '../../api/coffre'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formaterTaille, lireEnBase64, problemeDeFichier } from '../../lib/fichiers'
import { formatDate } from '../../lib/format'

/**
 * Coffre-fort d'un intérimaire : bulletins de paie et autres documents que l'agence dépose pour lui. Les fichiers
 * sont chiffrés côté API ; l'intérimaire les retrouve dans « Mes documents ».
 */
export function CarteCoffre({ idInterimaire }: { idInterimaire: number }) {
  const documents = useAsync(() => listerCoffre(idInterimaire), [idInterimaire])
  const [categorie, setCategorie] = useState<CategorieCoffre>('bulletin_paie')
  const [libelle, setLibelle] = useState('')
  const [fichier, setFichier] = useState<File>()
  const [aRetirer, setARetirer] = useState<DocumentCoffre>()
  const [erreur, setErreur] = useState<Error>()

  function choisir(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    const probleme = f && problemeDeFichier(f)
    setErreur(probleme ? new Error(probleme) : undefined)
    setFichier(f && !probleme ? f : undefined)
  }

  async function deposer(e: FormEvent) {
    e.preventDefault()
    if (!fichier) return
    setErreur(undefined)
    try {
      await deposerDansLeCoffre(idInterimaire, {
        categorie,
        libelle: libelle.trim(),
        nom_fichier: fichier.name,
        contenu: await lireEnBase64(fichier),
      })
      setLibelle('')
      setFichier(undefined)
      ;(e.target as HTMLFormElement).reset()
      documents.reload()
    } catch (err) {
      setErreur(err as Error)
    }
  }

  async function agir(action: () => Promise<unknown>) {
    setErreur(undefined)
    try {
      await action()
      documents.reload()
    } catch (err) {
      setErreur(err as Error)
    }
  }

  return (
    <section className="card" aria-labelledby="titre-coffre-i">
      <h2 id="titre-coffre-i">Coffre-fort ({documents.data?.length ?? 0})</h2>
      {documents.error && <ErrorBanner error={documents.error} />}
      {erreur && <ErrorBanner error={erreur} />}
      {documents.data?.length === 0 && <p className="muted">Aucun document déposé.</p>}
      <ul className="liste-simple">
        {documents.data?.map((d) => (
          <li key={d.id_document}>
            <b>{d.libelle}</b> · {d.categorie === 'bulletin_paie' ? 'Bulletin de paie' : 'Autre'} · {d.nom_fichier} ({formaterTaille(d.taille)}) · déposé le{' '}
            {formatDate(d.depose_le)}{' '}
            <button type="button" className="btn secondaire petit" onClick={() => agir(() => telechargerDuCoffreAgence(idInterimaire, d.id_document, d.nom_fichier))}>
              Télécharger
            </button>{' '}
            <button type="button" className="btn secondaire petit" onClick={() => setARetirer(d)}>
              Retirer
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={deposer}>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="coffre-categorie">Type</label>
            <select id="coffre-categorie" value={categorie} onChange={(e) => setCategorie(e.target.value as CategorieCoffre)}>
              <option value="bulletin_paie">Bulletin de paie</option>
              <option value="autre">Autre document</option>
            </select>
          </div>
          <div className="champ">
            <label htmlFor="coffre-libelle">Intitulé (ex. « Bulletin octobre 2026 »)</label>
            <input id="coffre-libelle" type="text" required maxLength={150} value={libelle} onChange={(e) => setLibelle(e.target.value)} />
          </div>
        </div>
        <div className="champ">
          <label htmlFor="coffre-fichier">Fichier (PDF, JPEG ou PNG, 3 Mo au plus)</label>
          <input id="coffre-fichier" type="file" accept=".pdf,.jpg,.jpeg,.png" required onChange={choisir} />
        </div>
        <button type="submit" className="btn" disabled={!fichier || libelle.trim() === ''}>
          Déposer dans le coffre-fort
        </button>
      </form>
      {aRetirer && (
        <ConfirmDialog
          titre="Retirer ce document ?"
          message={`« ${aRetirer.libelle} » sera supprimé du coffre-fort de la personne.`}
          libelleConfirmer="Retirer"
          onConfirmer={() => {
            const d = aRetirer
            setARetirer(undefined)
            void agir(() => retirerDuCoffre(idInterimaire, d.id_document))
          }}
          onAnnuler={() => setARetirer(undefined)}
        />
      )}
    </section>
  )
}
