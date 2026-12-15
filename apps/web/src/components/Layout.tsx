import { useCallback, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import type { RoleCompte } from '../api/auth'
import { effacerJeton } from '../api/client'
import { useATraiter } from '../hooks/useATraiter'
import { useEtiquettesTableaux } from '../hooks/useEtiquettesTableaux'
import { useInclinaison } from '../hooks/useInclinaison'
import { useHauteurEntete } from '../hooks/useHauteurEntete'
import { useMenuReduit } from '../hooks/useMenuReduit'
import { useRaccourcis } from '../hooks/useRaccourcis'
import { ENTREES, type Compteur } from '../lib/navigation'
import { useProfil } from '../session/Session'
import { ApercuSurvol } from './ApercuSurvol'
import { CentreNotifications } from './CentreNotifications'
import { FicheFlottante } from './FicheFlottante'
import { DateHeure } from './DateHeure'
import { IconeMenu } from './IconeMenu'
import { MenuLateral } from './MenuLateral'
import { Marque } from './Marque'
import { BandeauModeTest } from './BandeauModeTest'
import { DecorSaison } from './DecorSaison'
import { MotifEntete } from './MotifEntete'
import { FournisseurNotifications } from './Notifications'
import { PaletteRecherche } from './PaletteRecherche'
import { VisiteGuidee, visiteAFaire } from './VisiteGuidee'

const LIBELLES_ROLE: Record<RoleCompte, string> = {
  admin: 'Administrateur',
  recruteur: 'Recruteur',
  lecteur: 'Lecture seule',
  interimaire: 'Intérimaire',
  candidat: 'Candidat',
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
  const entete = useRef<HTMLElement>(null)
  const [menuReduit, basculerMenu] = useMenuReduit()
  useHauteurEntete(entete)
  useEtiquettesTableaux(() => contenu.current)
  useInclinaison(() => contenu.current)
  const navigate = useNavigate()
  // Les compteurs sont rechargés à chaque changement de page : ils restent justes après une validation.
  const { pathname, search } = useLocation()
  const aTraiter = useATraiter(pathname)
  const nombres: Record<Compteur, number> = {
    propositions: aTraiter.propositions.length,
    messages: aTraiter.messages.length,
    echeances: aTraiter.echeances.length,
    signalements: aTraiter.nombreDeSignalements,
    veille: aTraiter.veille.length,
    demandes: aTraiter.demandes,
  }
  const [recherche, setRecherche] = useState(false)
  // Première ouverture, ou « Revoir la visite guidée » des Paramètres (adresse ?visite=1).
  const [premiereVisite, setPremiereVisite] = useState(visiteAFaire)
  const visite = premiereVisite || new URLSearchParams(search).get('visite') === '1'
  const ouvrirRecherche = useCallback(() => setRecherche(true), [])
  const allerA = useCallback(
    (lettre: string) => {
      const entree = ENTREES.find((e) => e.raccourci === lettre && (!e.admin || profil.role === 'admin'))
      if (entree) navigate(entree.vers, { viewTransition: true })
      return entree !== undefined
    },
    [navigate, profil.role],
  )
  useRaccourcis({ ouvrirRecherche, allerA })

  function deconnecter() {
    effacerJeton()
    navigate('/connexion', { replace: true })
  }

  return (
    <FournisseurNotifications>
    <div className="shell" data-menu={menuReduit ? 'reduit' : undefined}>
      <div className="fond-image" aria-hidden="true" />
      <BandeauModeTest via={profil.via} />
      <header className="topbar" ref={entete}>
        <MotifEntete />
        <DecorSaison />
        <Marque grande />
        <DateHeure prenom={profil.via === 'jeton' ? profil.nom.split(' ')[0] : undefined} />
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
          <button type="button" className="reglages" aria-label="Rechercher (Ctrl+K)" title="Rechercher (Ctrl+K ou /)" onClick={ouvrirRecherche}>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="icone">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l5 5" />
            </svg>
          </button>
          <CentreNotifications donnees={aTraiter} />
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
      <MenuLateral
        entrees={ENTREES.filter((e) => !e.admin || profil.role === 'admin')}
        nombres={nombres}
        reduit={menuReduit}
        onBascule={basculerMenu}
      />
      <main className="contenu" ref={contenu}>
        <Outlet />
      </main>
      <ApercuSurvol zone={() => contenu.current} />
      <FicheFlottante zone={() => contenu.current} />
      {visite && (
        <VisiteGuidee
          onFermer={() => {
            setPremiereVisite(false)
            navigate(pathname, { replace: true })
          }}
        />
      )}
      {recherche && <PaletteRecherche admin={profil.role === 'admin'} onFermer={() => setRecherche(false)} />}
    </div>
    </FournisseurNotifications>
  )
}
