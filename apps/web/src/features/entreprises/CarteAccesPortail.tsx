import { useState, type FormEvent } from 'react'
import {
  creerAccesPortail,
  listerAccesPortail,
  revoquerAccesPortail,
  type AccesPortail,
  type AccesPortailCree,
} from '../../api/entreprises'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatDate, formatDateHeure } from '../../lib/format'

/**
 * Carte « Portail entreprise » : l'entreprise exprime ses besoins et valide les heures par un lien secret (sans compte).
 * Le lien n'est montré qu'une fois, à la création : seule son empreinte est conservée. Il se révoque à tout moment.
 */
export function CarteAccesPortail({ idEntreprise }: { idEntreprise: number }) {
  const acces = useAsync(() => listerAccesPortail(idEntreprise), [idEntreprise])
  const [libelle, setLibelle] = useState('')
  const [envoyer, setEnvoyer] = useState(false)
  const [cree, setCree] = useState<AccesPortailCree>()
  const [aRevoquer, setARevoquer] = useState<AccesPortail>()
  const [erreur, setErreur] = useState<Error>()
  const [copie, setCopie] = useState(false)

  async function creer(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    setCopie(false)
    try {
      setCree(await creerAccesPortail(idEntreprise, libelle.trim() || null, envoyer))
      setLibelle('')
      acces.reload()
    } catch (err) {
      setErreur(err as Error)
    }
  }

  async function revoquer(a: AccesPortail) {
    setARevoquer(undefined)
    setErreur(undefined)
    try {
      await revoquerAccesPortail(idEntreprise, a.id_acces)
      acces.reload()
    } catch (err) {
      setErreur(err as Error)
    }
  }

  async function copier(lien: string) {
    try {
      await navigator.clipboard.writeText(lien)
      setCopie(true)
    } catch {
      setCopie(false)
    }
  }

  return (
    <section className="card" aria-labelledby="titre-portail">
      <h2 id="titre-portail">Portail entreprise</h2>
      <p className="muted small">
        Un lien secret permet à l'entreprise d'exprimer ses besoins et de valider les heures. Valable 90 jours, révocable.
      </p>
      {acces.error && <ErrorBanner error={acces.error} />}
      {erreur && <ErrorBanner error={erreur} />}

      {cree && (
        <div className="info" role="status">
          <b>Lien créé : copiez-le maintenant, il ne sera plus affiché.</b>
          {cree.envoye && <div>Il a aussi été envoyé par mail à l'adresse de contact.</div>}
          <div className="mono small" style={{ wordBreak: 'break-all' }}>
            {cree.lien}
          </div>
          <button type="button" className="btn secondaire petit" onClick={() => copier(cree.lien)}>
            {copie ? '✔ Copié' : 'Copier le lien'}
          </button>
        </div>
      )}

      <ul className="liste-simple">
        {acces.data?.map((a) => {
          const revoque = a.revoque_le !== null
          return (
            <li key={a.id_acces}>
              <b>{a.libelle ?? 'Accès'}</b> · créé le {formatDate(a.cree_le)} · expire le {formatDate(a.expire_le)}{' '}
              {revoque ? (
                <span className="badge ko">
                  <span aria-hidden="true">✖</span> Révoqué
                </span>
              ) : (
                <span className="badge ok">
                  <span aria-hidden="true">✔</span> Actif
                </span>
              )}
              {a.dernier_acces && <span className="small muted"> · dernière visite {formatDateHeure(a.dernier_acces)}</span>}
              {!revoque && (
                <button type="button" className="btn secondaire petit" style={{ marginLeft: 8 }} onClick={() => setARevoquer(a)}>
                  Révoquer
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <form onSubmit={creer}>
        <div className="champ">
          <label htmlFor="acces-libelle">Nom du lien (facultatif, ex. « Responsable magasin »)</label>
          <input id="acces-libelle" type="text" maxLength={100} value={libelle} onChange={(e) => setLibelle(e.target.value)} />
        </div>
        <label className="choix">
          <input type="checkbox" checked={envoyer} onChange={(e) => setEnvoyer(e.target.checked)} />
          Envoyer le lien par mail à l'entreprise
        </label>
        <button type="submit" className="btn">
          Créer un lien d'accès
        </button>
      </form>

      {aRevoquer && (
        <ConfirmDialog
          titre="Révoquer ce lien ?"
          message="L'entreprise ne pourra plus l'utiliser. Vous pourrez en créer un nouveau."
          libelleConfirmer="Révoquer"
          onConfirmer={() => revoquer(aRevoquer)}
          onAnnuler={() => setARevoquer(undefined)}
        />
      )}
    </section>
  )
}
