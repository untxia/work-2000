import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { effacerJeton } from '../api/client'
import { monEspace } from '../api/moi'
import { ContexteEspace } from '../features/espace/EspaceContexte'
import { useAsync } from '../hooks/useAsync'
import { useProfil } from '../session/Session'
import { ErrorBanner } from './ErrorBanner'
import { Marque } from './Marque'

/**
 * Cadre de l'espace personnel d'un intérimaire ou d'un candidat : simple et pensé pour le téléphone (en-tête, des
 * onglets, contenu). Un candidat n'a que son profil : le planning, les heures, les absences, les documents, les demandes et les pièces sont réservés aux
 * intérimaires. Les écrans lisent le profil par `useEspace()`.
 */
export function LayoutPersonnel() {
  const connecte = useProfil()
  const navigate = useNavigate()
  const moi = useAsync(monEspace, [])

  if (moi.error) return <ErrorBanner error={moi.error} />
  if (!moi.data) return <p className="muted" style={{ padding: 24 }}>Chargement…</p>
  const profil = moi.data
  const interimaire = profil.type === 'interimaire'
  const manquants = profil.a_completer.length

  function deconnecter() {
    effacerJeton()
    navigate('/connexion', { replace: true })
  }

  return (
    <ContexteEspace.Provider value={{ profil, recharger: moi.reload }}>
      <div className="espace">
        <header className="espace-entete">
          <Marque sansLogo />
          <div className="espace-compte">
            <span>
              {profil.prenom} {profil.nom}
              <span className="muted small"> · {connecte.role === 'candidat' ? 'Candidat' : 'Intérimaire'}</span>
            </span>
            <button type="button" className="btn secondaire petit" onClick={deconnecter}>
              Se déconnecter
            </button>
          </div>
        </header>
        <nav className="espace-onglets" aria-label="Mon espace">
          {interimaire && (
            <>
              <NavLink to="/mon-espace/planning">Planning</NavLink>
              <NavLink to="/mon-espace/heures">Heures</NavLink>
              <NavLink to="/mon-espace/absences">Absences</NavLink>
              <NavLink to="/mon-espace/documents">Documents</NavLink>
              <NavLink to="/mon-espace/demandes">Demandes</NavLink>
              <NavLink to="/mon-espace/pieces">
                Pièces
                {manquants > 0 && (
                  <span className="compteur" aria-label={`${manquants} à compléter`}>
                    {manquants}
                  </span>
                )}
              </NavLink>
            </>
          )}
          <NavLink to="/mon-espace/profil">Mon profil</NavLink>
        </nav>
        <main className="espace-contenu">
          <Outlet />
        </main>
      </div>
    </ContexteEspace.Provider>
  )
}
