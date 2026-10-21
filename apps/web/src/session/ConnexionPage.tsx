import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { estPersonnel, seConnecter } from '../api/auth'
import { enregistrerJeton } from '../api/client'
import { ChampMotDePasse } from '../components/ChampMotDePasse'
import { ErrorBanner } from '../components/ErrorBanner'
import { lazy, Suspense } from 'react'
import { LogoVyra } from '../components/LogoVyra'
import { Marque } from '../components/Marque'

// Le logo en volume (Three.js) se charge après la page : le formulaire apparaît tout de suite.
const Logo3D = lazy(() => import('../components/Logo3D').then((m) => ({ default: m.Logo3D })))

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
      navigate(estPersonnel(connexion.role) ? '/mon-espace' : '/', { replace: true })
    } catch (e) {
      setErreur(e as Error)
      setEnCours(false)
    }
  }

  return (
    <main className="connexion">
      <div className="card">
        <Suspense fallback={<div className="logo-3d logo-plat" style={{ height: 200 }}><LogoVyra taille={110} titre="Vyra" /></div>}>
          <Logo3D hauteur={200} />
        </Suspense>
        <Marque grande sansLogo />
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
          <ChampMotDePasse
            id="mot-de-passe"
            libelle="Mot de passe"
            autoComplete="current-password"
            value={motDePasse}
            onChange={setMotDePasse}
          />
          <button type="submit" className="btn" disabled={enCours}>
            Se connecter
          </button>
          <p>
            <Link to="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
          </p>
        </form>
      </div>
    </main>
  )
}
