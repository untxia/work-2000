import { useState } from 'react'
import { accesDeLaPersonne, changerAcces, inviterLaPersonne, type Invitation, type TypePersonne } from '../../api/invitations'
import { ErrorBanner } from '../../components/ErrorBanner'
import { useAsync } from '../../hooks/useAsync'
import { formatDateHeure } from '../../lib/format'

/**
 * Carte « Espace personnel » d'une fiche (intérimaire ou candidat) : la personne a-t-elle ouvert son accès ?
 * L'agence l'invite (lien de 7 jours, envoyé par mail si c'est possible, sinon à transmettre soi-même),
 * peut le renouveler, et couper ou rétablir l'accès sans rien supprimer.
 */
export function CarteAcces({ type, id }: { type: TypePersonne; id: number }) {
  const acces = useAsync(() => accesDeLaPersonne(type, id), [type, id])
  const [invitation, setInvitation] = useState<Invitation>()
  const [erreur, setErreur] = useState<Error>()
  const [copie, setCopie] = useState(false)

  async function agir(action: () => Promise<unknown>) {
    setErreur(undefined)
    try {
      await action()
      acces.reload()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  const inviter = () => agir(async () => setInvitation(await inviterLaPersonne(type, id)))

  async function copier(lien: string) {
    try {
      await navigator.clipboard.writeText(lien)
      setCopie(true)
    } catch {
      setCopie(false)
    }
  }

  const a = acces.data
  return (
    <section className="card" aria-labelledby={`titre-acces-${type}`}>
      <h2 id={`titre-acces-${type}`}>Espace personnel</h2>
      {acces.error && <ErrorBanner error={acces.error} />}
      {erreur && <ErrorBanner error={erreur} />}
      {a && !a.existe && (
        <>
          <p className="muted">
            Pas encore d'accès : la personne ne peut pas se connecter. Invitée, elle crée son mot de passe puis complète son
            dossier{type === 'interimaires' ? ', voit son planning et déclare ses absences' : ''}.
          </p>
          <button type="button" className="btn" onClick={inviter}>
            Inviter à ouvrir son espace
          </button>
        </>
      )}
      {a?.existe && (
        <>
          <p>
            {a.actif ? <span className="badge ok">✔ Accès actif</span> : <span className="badge ko">✖ Accès coupé</span>}{' '}
            <span className="small muted">
              {a.derniere_connexion
                ? `Dernière connexion : ${formatDateHeure(a.derniere_connexion)}`
                : 'Jamais connectée : elle n\'a pas encore créé son mot de passe.'}
            </span>
          </p>
          <div className="actions">
            {a.actif && (
              <button type="button" className="btn secondaire" onClick={inviter}>
                {a.derniere_connexion ? 'Renvoyer un lien de mot de passe' : "Renvoyer l'invitation"}
              </button>
            )}
            <button type="button" className="btn secondaire" onClick={() => agir(() => changerAcces(type, id, !a.actif))}>
              {a.actif ? "Couper l'accès" : "Rétablir l'accès"}
            </button>
          </div>
        </>
      )}
      {invitation && (
        <div className="info" role="status">
          {invitation.mail_envoye ? (
            <p style={{ margin: 0 }}>✔ Lien envoyé par mail à {invitation.email}.</p>
          ) : invitation.lien ? (
            <p style={{ margin: 0 }}>
              Le mail n'est pas parti{invitation.raison_mail ? ` (${invitation.raison_mail})` : ''} : transmettez ce lien à la
              personne (valable 7 jours).
            </p>
          ) : (
            <p style={{ margin: 0 }}>
              Le mail n'est pas parti{invitation.raison_mail ? ` (${invitation.raison_mail})` : ''}. La personne s'est déjà
              connectée : pour sa sécurité, le lien ne part que par mail (ou elle utilise « Mot de passe oublié »).
            </p>
          )}
          {invitation.lien && (
            <>
              <div className="champ">
                <label htmlFor={`lien-${type}`}>Lien d'invitation</label>
                <input id={`lien-${type}`} type="text" readOnly value={invitation.lien} onFocus={(e) => e.target.select()} />
              </div>
              <button type="button" className="btn secondaire petit" onClick={() => copier(invitation.lien ?? '')}>
                {copie ? '✔ Lien copié' : 'Copier le lien'}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
