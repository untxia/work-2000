import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { demanderReinitialisation } from '../api/auth'
import { ErrorBanner } from '../components/ErrorBanner'
import { Marque } from '../components/Marque'

/**
 * Mot de passe oublié : on saisit son email, on reçoit un lien. La réponse est la même que le compte existe ou
 * non (l'API ne le dit pas), donc l'écran non plus.
 */
export function MotDePasseOubliePage() {
  const [email, setEmail] = useState('')
  const [reponse, setReponse] = useState<string>()
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(undefined)
    try {
      setReponse((await demanderReinitialisation(email)).message)
    } catch (err) {
      setErreur(err as Error)
    } finally {
      setEnCours(false)
    }
  }

  return (
    <main className="connexion">
      <div className="card">
        <Marque grande sansLogo />
        <h1 style={{ margin: '16px 0' }}>Mot de passe oublié</h1>
        {reponse ? (
          <>
            <div className="info" role="status">
              {reponse}
            </div>
            <p className="muted small">
              Le lien est valable une heure. Pensez à regarder dans vos courriers indésirables.
            </p>
          </>
        ) : (
          <form onSubmit={soumettre}>
            <p className="muted">Indiquez l'email de votre compte : nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
            {erreur && <ErrorBanner error={erreur} />}
            <div className="champ">
              <label htmlFor="email-oubli">Email</label>
              <input
                id="email-oubli"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn" disabled={enCours}>
              Envoyer le lien
            </button>
          </form>
        )}
        <p>
          <Link to="/connexion">‹ Retour à la connexion</Link>
        </p>
      </div>
    </main>
  )
}
