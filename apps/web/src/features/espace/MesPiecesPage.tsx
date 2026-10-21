import { useState, type FormEvent } from 'react'
import { deposerUnDocument, mesDocuments, modifierMonProfil, retirerMonDocument, telechargerMonDocument, type EtatPiece, type MonDocument, type PieceDemandee } from '../../api/moi'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { formatDate } from '../../lib/format'
import { formaterTaille, lireEnBase64, problemeDeFichier } from '../../lib/fichiers'
import { useEspace } from './EspaceContexte'

const ETATS: Record<EtatPiece, { classe: string; icone: string; libelle: string }> = {
  manquant: { classe: 'ko', icone: '✖', libelle: 'À fournir' },
  a_verifier: { classe: 'warn', icone: '○', libelle: 'Reçue, en cours de vérification' },
  verifie: { classe: 'ok', icone: '✔', libelle: 'Validée' },
  refuse: { classe: 'ko', icone: '✖', libelle: 'Refusée : à redéposer' },
  expire: { classe: 'ko', icone: '⚠', libelle: 'Expirée : à renouveler' },
}

/** Dépôt d'une pièce : un fichier (PDF, JPEG ou PNG, 3 Mo au plus) et, si elle en a une, sa date d'expiration. */
function DepotDialog({ piece, onFermer, onDepose }: { piece: PieceDemandee; onFermer: () => void; onDepose: () => void }) {
  const [fichier, setFichier] = useState<File>()
  const [expiration, setExpiration] = useState('')
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  async function envoyer(e: FormEvent) {
    e.preventDefault()
    if (!fichier) return setErreur(new Error('Choisissez un fichier.'))
    const probleme = problemeDeFichier(fichier)
    if (probleme) return setErreur(new Error(probleme))
    setEnCours(true)
    setErreur(undefined)
    try {
      await deposerUnDocument({
        type_document: piece.type_document,
        nom_fichier: fichier.name,
        contenu: await lireEnBase64(fichier),
        date_expiration: expiration ? `${expiration}T23:59:59` : null,
      })
      onDepose()
    } catch (err) {
      setErreur(err as Error)
      setEnCours(false)
    }
  }

  return (
    <Modal titre={`Déposer : ${piece.libelle}`} onFermer={onFermer}>
      <form onSubmit={envoyer}>
        {erreur && <ErrorBanner error={erreur} />}
        <div className="champ">
          <label htmlFor="fichier-piece">Fichier (PDF, photo JPEG ou image PNG, 3 Mo au plus)</label>
          <input
            id="fichier-piece"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            onChange={(e) => setFichier(e.target.files?.[0])}
          />
        </div>
        <div className="champ">
          <label htmlFor="expiration-piece">Date d'expiration du document (facultatif)</label>
          <input id="expiration-piece" type="date" value={expiration} onChange={(e) => setExpiration(e.target.value)} />
        </div>
        <p className="small muted">
          Votre fichier est conservé chiffré et ne sert qu'à votre agence. Il sera vérifié avant d'être validé.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="btn" disabled={enCours}>
            {enCours ? 'Envoi…' : 'Envoyer'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** Une donnée à saisir (RIB, numéro de sécurité sociale) : jamais réaffichée en clair, seulement masquée. */
function Donnee({ libelle, aide, masque, champ }: { libelle: string; aide: string; masque: string | null; champ: 'rib' | 'numero_secu' }) {
  const { recharger } = useEspace()
  const [valeur, setValeur] = useState('')
  const [modification, setModification] = useState(false)
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  async function enregistrer(e: FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(undefined)
    try {
      await modifierMonProfil({ [champ]: valeur })
      setValeur('')
      setModification(false)
      recharger()
    } catch (err) {
      setErreur(err as Error)
    } finally {
      setEnCours(false)
    }
  }

  if (masque && !modification) {
    return (
      <div className="piece-perso">
        <div>
          <b>{libelle}</b> <span className="badge ok">✔ Enregistré</span>
          <div className="small muted">{masque}</div>
        </div>
        <button type="button" className="btn secondaire petit" onClick={() => setModification(true)}>
          Modifier
        </button>
      </div>
    )
  }
  return (
    <form className="piece-perso" onSubmit={enregistrer}>
      <div style={{ flex: 1 }}>
        {erreur && <ErrorBanner error={erreur} />}
        <label htmlFor={`donnee-${champ}`}>
          <b>{libelle}</b> {!masque && <span className="badge ko">✖ À fournir</span>}
        </label>
        <input id={`donnee-${champ}`} type="text" autoComplete="off" required placeholder={aide} value={valeur} onChange={(e) => setValeur(e.target.value)} />
      </div>
      <button type="submit" className="btn petit" disabled={enCours || valeur.trim() === ''}>
        Enregistrer
      </button>
    </form>
  )
}

/**
 * Mes pièces : ce que mon agence me demande (RIB, numéro de sécurité sociale, pièces à déposer), l'état de chacune,
 * et mes dépôts. Une pièce déposée est « à vérifier » jusqu'au contrôle de l'agence ; refusée, elle s'explique.
 */
export function MesPiecesPage() {
  const { profil, recharger } = useEspace()
  const documents = useAsync(mesDocuments, [])
  const depots = documents.data
  const [depot, setDepot] = useState<PieceDemandee>()
  const [aRetirer, setARetirer] = useState<MonDocument>()
  const [erreur, setErreur] = useState<Error>()

  const dernierRefus = (type: string) => documents.data?.documents.find((d) => d.type_document === type && d.verification === 'refuse')

  async function retirer(d: MonDocument) {
    setARetirer(undefined)
    setErreur(undefined)
    try {
      await retirerMonDocument(d.id_document)
      documents.reload()
      recharger()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  async function telecharger(d: MonDocument) {
    setErreur(undefined)
    try {
      await telechargerMonDocument(d.id_document, d.nom_fichier ?? 'piece')
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <>
      <h1>Mes pièces</h1>
      <p className="muted">Votre agence a besoin de ces éléments pour vous faire travailler (contrat, déclaration d'embauche, paie).</p>
      {documents.error && <ErrorBanner error={documents.error} />}
      {erreur && <ErrorBanner error={erreur} />}

      <section className="card" aria-labelledby="titre-donnees">
        <h2 id="titre-donnees">Mes informations</h2>
        <Donnee libelle="RIB (IBAN)" aide="FR76 …" masque={profil.rib_masque} champ="rib" />
        <Donnee libelle="Numéro de sécurité sociale" aide="15 chiffres" masque={profil.numero_secu_masque} champ="numero_secu" />
      </section>

      <section className="card" aria-labelledby="titre-pieces">
        <h2 id="titre-pieces">Pièces à déposer</h2>
        {documents.loading && !documents.data && <p className="muted">Chargement…</p>}
        {documents.data?.requis.map((p) => {
          const etat = ETATS[p.etat]
          const refus = p.etat === 'refuse' ? dernierRefus(p.type_document) : undefined
          return (
            <div key={p.type_document} className="piece-perso">
              <div>
                <b>{p.libelle.replace(/^./, (c) => c.toUpperCase())}</b>{' '}
                <span className={`badge ${etat.classe}`}>
                  <span aria-hidden="true">{etat.icone}</span> {etat.libelle}
                </span>
                {refus?.commentaire && <div className="small">Raison : {refus.commentaire}</div>}
              </div>
              {p.etat !== 'verifie' && (
                <button type="button" className={p.etat === 'a_verifier' ? 'btn secondaire petit' : 'btn petit'} onClick={() => setDepot(p)}>
                  {p.etat === 'manquant' ? 'Déposer' : 'Redéposer'}
                </button>
              )}
            </div>
          )
        })}
      </section>

      {depots && depots.documents.length > 0 && (
        <section className="card" aria-labelledby="titre-depots">
          <h2 id="titre-depots">Mes dépôts</h2>
          <ul className="liste-absences">
            {depots.documents.map((d) => (
              <li key={d.id_document}>
                <div>
                  <b>{d.nom_fichier ?? 'Pièce'}</b>
                  <div className="small muted">
                    {depots.requis.find((p) => p.type_document === d.type_document)?.libelle ?? d.type_document} · déposée le {formatDate(d.date_reception)}
                    {d.taille ? ` · ${formaterTaille(d.taille)}` : ''}
                  </div>
                </div>
                <span className="actions">
                  {d.nom_fichier && (
                    <button type="button" className="btn secondaire petit" onClick={() => telecharger(d)}>
                      Télécharger
                    </button>
                  )}
                  {d.verification !== 'verifie' && (
                    <button type="button" className="btn secondaire petit" onClick={() => setARetirer(d)}>
                      Retirer
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {depot && (
        <DepotDialog
          piece={depot}
          onFermer={() => setDepot(undefined)}
          onDepose={() => {
            setDepot(undefined)
            documents.reload()
            recharger()
          }}
        />
      )}
      {aRetirer && (
        <ConfirmDialog
          titre="Retirer cette pièce ?"
          message="Le fichier sera supprimé. Vous pourrez en déposer un autre."
          libelleConfirmer="Retirer la pièce"
          onConfirmer={() => retirer(aRetirer)}
          onAnnuler={() => setARetirer(undefined)}
        />
      )}
    </>
  )
}
