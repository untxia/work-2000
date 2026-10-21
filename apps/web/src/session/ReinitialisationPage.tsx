import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { reinitialiserMotDePasse } from '../api/auth'
import { ChampMotDePasse } from '../components/ChampMotDePasse'
import { ErrorBanner } from '../components/ErrorBanner'
import { Marque } from '../components/Marque'

/** Longueur minimale d'un mot de passe : la même règle que l'API (services/comptes.py), qui reste juge. */
const LONGUEUR_MINIMALE = 10

/** Page ouverte par le lien du mail : choisir un nouveau mot de passe. Le jeton vient de l'adresse (`?jeton=`). */
export function ReinitialisationPage() {
  const jeton = useSearchParams()[0].get('jeton')
  const [motDePasse, setMotDePasse] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [erreur, setErreur] = useState<Error>()
  const [enCours, setEnCours] = useState(false)
  const [fait, setFait] = useState(false)

  const different = confirmation !== '' && confirmation !== motDePasse

  async function soumettre(e: FormEvent) {
    e.preventDefault()
    if (!jeton || different) return
    setEnCours(true)
    setErreur(undefined)
    try {
      await reinitialiserMotDePasse(jeton, motDePasse)
      setFait(true)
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
        <h1 style={{ margin: '16px 0' }}>Nouveau mot de passe</h1>
        {!jeton ? (
          <div className="alerte" role="alert">
            <span aria-hidden="true">✖</span>
            <div>
              Ce lien est incomplet. <Link to="/mot-de-passe-oublie">Refaire une demande</Link>
            </div>
          </div>
        ) : fait ? (
          <>
            <div className="info" role="status">
              ✔ Votre mot de passe est changé.
            </div>
            <p>
              <Link className="btn" to="/connexion">
                Se connecter
              </Link>
            </p>
          </>
        ) : (
          <form onSubmit={soumettre}>
            {erreur && (
              <>
                <ErrorBanner error={erreur} />
                <p>
                  <Link to="/mot-de-passe-oublie">Refaire une demande de lien</Link>
                </p>
              </>
            )}
            <ChampMotDePasse
              id="nouveau-mot-de-passe"
              libelle={`Nouveau mot de passe (${LONGUEUR_MINIMALE} caractères au moins)`}
              autoComplete="new-password"
              minLength={LONGUEUR_MINIMALE}
              value={motDePasse}
              onChange={setMotDePasse}
            />
            <ChampMotDePasse
              id="confirmation-mot-de-passe"
              libelle="Confirmez le mot de passe"
              autoComplete="new-password"
              value={confirmation}
              onChange={setConfirmation}
            />
            {different && (
              <p className="erreur-champ" role="alert">
                <span aria-hidden="true">✖</span> Les deux mots de passe ne sont pas identiques.
              </p>
            )}
            <button type="submit" className="btn" disabled={enCours || different}>
              Changer le mot de passe
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
