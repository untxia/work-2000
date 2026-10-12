import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { seConnecter } from '../api/auth'
import { enregistrerJeton } from '../api/client'
import { ErrorBanner } from '../components/ErrorBanner'

/** Page de connexion : email et mot de passe, puis retour à l'accueil. */
export function ConnexionPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(undefined)
    try {
      const connexion = await seConnecter(email, motDePasse)
      enregistrerJeton(connexion.jeton)
      navigate('/', { replace: true })
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  return (
    <main className="connexion">
      <div className="card">
        <img className="w2k-logo w2k-logo--light" src="/logo.png" alt="Work 2000 — au cœur de l'emploi" />
        <img className="w2k-logo w2k-logo--dark" src="/logo-sombre.png" alt="Work 2000 — au cœur de l'emploi" />
        <h1 style={{ margin: '16px 0' }}>Connexion</h1>
        <form onSubmit={soumettre}>
          {erreur && <ErrorBanner error={erreur} />}
          <div className="champ">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="text"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="champ">
            <label htmlFor="mot-de-passe">Mot de passe</label>
            <input
              id="mot-de-passe"
              type="password"
              autoComplete="current-password"
              required
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
            />
          </div>
          <button type="submit" className="btn" disabled={enCours}>
            Se connecter
          </button>
        </form>
      </div>
    </main>
  )
}
