import { useState, type FormEvent } from 'react'
import {
  creerUtilisateur,
  listerUtilisateurs,
  modifierUtilisateur,
  type Role,
  type Utilisateur,
} from '../../api/auth'
import { ErrorBanner } from '../../components/ErrorBanner'
import { Modal } from '../../components/Modal'
import { useAsync } from '../../hooks/useAsync'
import { formatDateHeure } from '../../lib/format'

const LIBELLES_ROLE: Record<Role, string> = { admin: 'Administrateur', recruteur: 'Recruteur', lecteur: 'Lecture seule' }
const ROLES = Object.keys(LIBELLES_ROLE) as Role[]

function NouveauCompte({ onFermer, onCree }: { onFermer: () => void; onCree: () => void }) {
  const [nom, setNom] = useState('')
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [role, setRole] = useState<Role>('recruteur')
  const [erreur, setErreur] = useState<Error>()

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    try {
      await creerUtilisateur({ nom, email, mot_de_passe: motDePasse, role })
      onCree()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <Modal titre="Créer un compte" onFermer={onFermer}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        <div className="champ">
          <label htmlFor="compte-nom">Nom *</label>
          <input id="compte-nom" type="text" required value={nom} onChange={(e) => setNom(e.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="compte-email">Email *</label>
          <input id="compte-email" type="text" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="grille2">
          <div className="champ">
            <label htmlFor="compte-mdp">Mot de passe * (10 caractères minimum)</label>
            <input
              id="compte-mdp"
              type="password"
              autoComplete="new-password"
              required
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
            />
          </div>
          <div className="champ">
            <label htmlFor="compte-role">Rôle</label>
            <select id="compte-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {LIBELLES_ROLE[r]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="btn">
            Créer le compte
          </button>
        </div>
      </form>
    </Modal>
  )
}

function NouveauMotDePasse({ compte, onFermer }: { compte: Utilisateur; onFermer: () => void }) {
  const [motDePasse, setMotDePasse] = useState('')
  const [erreur, setErreur] = useState<Error>()

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setErreur(undefined)
    try {
      await modifierUtilisateur(compte.id_utilisateur, { mot_de_passe: motDePasse })
      onFermer()
    } catch (e) {
      setErreur(e as Error)
    }
  }

  return (
    <Modal titre={`Nouveau mot de passe — ${compte.nom}`} onFermer={onFermer}>
      <form onSubmit={soumettre}>
        {erreur && <ErrorBanner error={erreur} />}
        <div className="champ">
          <label htmlFor="nouveau-mdp">Nouveau mot de passe (10 caractères minimum)</label>
          <input
            id="nouveau-mdp"
            type="password"
            autoComplete="new-password"
            required
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
          />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondaire" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="btn">
            Enregistrer
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** Gestion des comptes (administrateurs) : créer, changer le rôle, désactiver, réinitialiser le mot de passe. */
export function UtilisateursPage() {
  const { data: comptes, error, loading, reload } = useAsync(listerUtilisateurs, [])
  const [creation, setCreation] = useState(false)
  const [motDePasse, setMotDePasse] = useState<Utilisateur>()
  const [erreurAction, setErreurAction] = useState<Error>()

  async function modifier(compte: Utilisateur, modification: { role?: Role; actif?: boolean }) {
    setErreurAction(undefined)
    try {
      await modifierUtilisateur(compte.id_utilisateur, modification)
      reload()
    } catch (e) {
      setErreurAction(e as Error)
    }
  }

  return (
    <>
      <div className="entete">
        <h1>Utilisateurs</h1>
        <button type="button" className="btn" onClick={() => setCreation(true)}>
          + Créer un compte
        </button>
      </div>
      <p className="muted">
        Administrateur : tout, comptes et suppression définitive. Recruteur : lecture et écriture. Lecture seule :
        consultation uniquement.
      </p>

      {error && <ErrorBanner error={error} />}
      {erreurAction && <ErrorBanner error={erreurAction} />}
      {loading && !comptes && <p className="muted">Chargement…</p>}

      {comptes && (
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Email</th>
              <th>Rôle</th>
              <th>Dernière connexion</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {comptes.map((c) => (
              <tr key={c.id_utilisateur}>
                <td>
                  {c.nom} {!c.actif && <span className="badge neutre">Désactivé</span>}
                </td>
                <td>{c.email}</td>
                <td>
                  <select
                    aria-label={`Rôle de ${c.nom}`}
                    value={c.role}
                    onChange={(e) => modifier(c, { role: e.target.value as Role })}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {LIBELLES_ROLE[r]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>{c.derniere_connexion ? formatDateHeure(c.derniere_connexion) : 'Jamais'}</td>
                <td>
                  <button type="button" className="btn secondaire petit" onClick={() => setMotDePasse(c)}>
                    Mot de passe
                  </button>{' '}
                  <button
                    type="button"
                    className="btn secondaire petit"
                    onClick={() => modifier(c, { actif: !c.actif })}
                  >
                    {c.actif ? 'Désactiver' : 'Réactiver'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {creation && (
        <NouveauCompte
          onFermer={() => setCreation(false)}
          onCree={() => {
            setCreation(false)
            reload()
          }}
        />
      )}
      {motDePasse && <NouveauMotDePasse compte={motDePasse} onFermer={() => setMotDePasse(undefined)} />}
    </>
  )
}
