import { useRef } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { effacerJeton } from '../api/client'
import { listerMessages } from '../api/messages'
import { listerAffectations } from '../api/missions'
import { listerObligations } from '../api/obligations'
import { useAsync } from '../hooks/useAsync'
import { useEtiquettesTableaux } from '../hooks/useEtiquettesTableaux'
import { useInclinaison } from '../hooks/useInclinaison'
import { useProfil } from '../session/Session'
import { ApercuSurvol } from './ApercuSurvol'
import { FicheFlottante } from './FicheFlottante'
import { Horloge } from './Horloge'
import { IconeMenu } from './IconeMenu'
import { Marque } from './Marque'
import { MotifEntete } from './MotifEntete'

type Compteur = 'propositions' | 'messages' | 'echeances'

const ENTREES: { vers: string; libelle: string; compteur?: Compteur; admin?: boolean }[] = [
  { vers: '/planning', libelle: 'Planning' },
  { vers: '/a-valider', libelle: 'À valider', compteur: 'propositions' },
  { vers: '/messages', libelle: 'Messages', compteur: 'messages' },
  { vers: '/echeances', libelle: 'Échéances', compteur: 'echeances' },
  { vers: '/missions', libelle: 'Missions' },
  { vers: '/interimaires', libelle: 'Intérimaires' },
  { vers: '/candidats', libelle: 'Candidats' },
  { vers: '/entreprises', libelle: 'Entreprises' },
  { vers: '/perimetres', libelle: 'Périmètres' },
  { vers: '/envois', libelle: 'Envois' },
  { vers: '/conformite', libelle: 'Conformité' },
  { vers: '/utilisateurs', libelle: 'Utilisateurs', admin: true },
  { vers: '/parametres', libelle: 'Paramètres' },
]

const LIBELLES_ROLE = { admin: 'Administrateur', recruteur: 'Recruteur', lecteur: 'Lecture seule' } as const

const dateDuJour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** Salutation selon l'heure : « Bonjour » jusqu'à 18 h, « Bonsoir » ensuite. */
function salutation(maintenant: Date): string {
  return maintenant.getHours() < 18 ? 'Bonjour' : 'Bonsoir'
}

/** Indicateurs du haut de page : ce qui attend l'utilisateur, un clic pour y aller. */
const INDICATEURS: { compteur: Compteur; vers: string; libelle: string; icone: string }[] = [
  { compteur: 'propositions', vers: '/a-valider', libelle: 'À valider', icone: '/a-valider' },
  { compteur: 'messages', vers: '/messages', libelle: 'Messages', icone: '/messages' },
  { compteur: 'echeances', vers: '/echeances', libelle: 'Échéances', icone: '/echeances' },
]

/** Cadre de l'application : barre du haut, menu et zone de contenu. */
export function Layout() {
  const profil = useProfil()
  const contenu = useRef<HTMLElement>(null)
  useEtiquettesTableaux(() => contenu.current)
  useInclinaison(() => contenu.current)
  const navigate = useNavigate()
  // Les compteurs sont rechargés à chaque changement de page : ils restent justes après une validation.
  const { pathname } = useLocation()
  const propositions = useAsync(() => listerAffectations('propose'), [pathname])
  const messages = useAsync(() => listerMessages('a_valider'), [pathname])
  const echeances = useAsync(() => listerObligations('a_faire'), [pathname])
  const nombres: Record<Compteur, number> = {
    propositions: propositions.data?.length ?? 0,
    messages: messages.data?.length ?? 0,
    echeances: echeances.data?.length ?? 0,
  }

  function deconnecter() {
    effacerJeton()
    navigate('/connexion', { replace: true })
  }

  return (
    <div className="shell">
      <div className="fond-image" aria-hidden="true" />
      <header className="topbar">
        <MotifEntete />
        <Marque grande />
        <div className="accueil">
          <span className="salut">
            {salutation(new Date())}
            {profil.via === 'jeton' ? ` ${profil.nom.split(' ')[0]}` : ''}
          </span>
          <span className="date">{dateDuJour.format(new Date())}</span>
        </div>
        <Horloge />
        <ul className="indicateurs" aria-label="À traiter">
          {INDICATEURS.map((i) => (
            <li key={i.compteur}>
              <NavLink to={i.vers} viewTransition className={nombres[i.compteur] > 0 ? 'indicateur actif' : 'indicateur'}>
                <IconeMenu vers={i.icone} taille={34} />
                <span className="indicateur-texte">
                  <span className="indicateur-nombre">{nombres[i.compteur]}</span>
                  <span className="indicateur-libelle">{i.libelle}</span>
                </span>
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="utilisateur">
          <NavLink to="/parametres" className="reglages" aria-label="Paramètres" title="Paramètres" viewTransition>
            <IconeMenu vers="/parametres" taille={34} />
          </NavLink>
          <span>
            {profil.nom} <span className="muted small">· {LIBELLES_ROLE[profil.role]}</span>
          </span>
          {profil.via === 'jeton' && (
            <button type="button" className="btn secondaire petit" onClick={deconnecter}>
              Se déconnecter
            </button>
          )}
        </div>
      </header>
      <nav className="menu" aria-label="Navigation principale">
        {ENTREES.filter((e) => !e.admin || profil.role === 'admin').map((e) => {
          const nombre = e.compteur ? nombres[e.compteur] : 0
          return (
            <NavLink key={e.vers} to={e.vers} viewTransition>
              <IconeMenu vers={e.vers} />
              {e.libelle}
              {nombre > 0 && (
                <span className="compteur" aria-label={`${nombre} en attente`}>
                  {nombre}
                </span>
              )}
            </NavLink>
          )
        })}
      </nav>
      <main className="contenu" ref={contenu}>
        <Outlet />
      </main>
      <ApercuSurvol zone={() => contenu.current} />
      <FicheFlottante zone={() => contenu.current} />
    </div>
  )
}
