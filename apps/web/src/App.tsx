import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { LayoutPersonnel } from './components/LayoutPersonnel'
import { CandidatDetailPage } from './features/candidats/CandidatDetailPage'
import { CandidatsPage } from './features/candidats/CandidatsPage'
import { DemandesPage } from './features/demandes/DemandesPage'
import { RelevesPage } from './features/releves/RelevesPage'
import { ConformitePage } from './features/conformite/ConformitePage'
import { PortailPage } from './features/portail/PortailPage'
import { ExperiencePage } from './features/experience/ExperiencePage'
import { EntrepriseDetailPage } from './features/entreprises/EntrepriseDetailPage'
import { EntreprisesPage } from './features/entreprises/EntreprisesPage'
import { EnvoisPage } from './features/envois/EnvoisPage'
import { AccueilEspace } from './features/espace/AccueilEspace'
import { MesDemandesPage } from './features/espace/MesDemandesPage'
import { MesDocumentsPage } from './features/espace/MesDocumentsPage'
import { MesHeuresPage } from './features/espace/MesHeuresPage'
import { MesAbsencesPage } from './features/espace/MesAbsencesPage'
import { MesPiecesPage } from './features/espace/MesPiecesPage'
import { MonPlanningPage } from './features/espace/MonPlanningPage'
import { MonProfilPage } from './features/espace/MonProfilPage'
import { InterimaireDetailPage } from './features/interimaires/InterimaireDetailPage'
import { InterimairesPage } from './features/interimaires/InterimairesPage'
import { MessagesPage } from './features/messages/MessagesPage'
import { AValiderPage } from './features/missions/AValiderPage'
import { MissionDetailPage } from './features/missions/MissionDetailPage'
import { MissionsPage } from './features/missions/MissionsPage'
import { ObligationsPage } from './features/obligations/ObligationsPage'
import { ParametresPage } from './features/parametres/ParametresPage'
import { PerimetreDetailPage } from './features/perimetres/PerimetreDetailPage'
import { PerimetresPage } from './features/perimetres/PerimetresPage'
import { PlanningPage } from './features/planning/PlanningPage'
import { SignalementsPage } from './features/signalements/SignalementsPage'
import { VigilancePage } from './features/vigilance/VigilancePage'
import { TableauDeBordPage } from './features/tableau/TableauDeBordPage'
import { UtilisateursPage } from './features/utilisateurs/UtilisateursPage'
import { ConnexionPage } from './session/ConnexionPage'
import { MotDePasseOubliePage } from './session/MotDePasseOubliePage'
import { ReinitialisationPage } from './session/ReinitialisationPage'
import { Session } from './session/Session'

/**
 * Routes de l'application. Ajouter un écran = ajouter une route ici et une entrée dans Layout.
 * Tout est sous <Session> (connexion exigée) sauf la connexion, le mot de passe oublié et le portail entreprise
 * (son lien secret fait office d'accès).
 */
export function App() {
  return (
    <Routes>
      <Route path="/connexion" element={<ConnexionPage />} />
      <Route path="/portail" element={<PortailPage />} />
      <Route path="/mot-de-passe-oublie" element={<MotDePasseOubliePage />} />
      <Route path="/reinitialiser" element={<ReinitialisationPage />} />
      <Route
        path="/mon-espace"
        element={
          <Session espace>
            <LayoutPersonnel />
          </Session>
        }
      >
        <Route index element={<AccueilEspace />} />
        <Route path="planning" element={<MonPlanningPage />} />
        <Route path="heures" element={<MesHeuresPage />} />
        <Route path="absences" element={<MesAbsencesPage />} />
        <Route path="documents" element={<MesDocumentsPage />} />
        <Route path="demandes" element={<MesDemandesPage />} />
        <Route path="pieces" element={<MesPiecesPage />} />
        <Route path="profil" element={<MonProfilPage />} />
        <Route path="*" element={<p>Page introuvable.</p>} />
      </Route>
      <Route
        element={
          <Session>
            <Layout />
          </Session>
        }
      >
        <Route index element={<Navigate to="/planning" replace />} />
        <Route path="/a-valider" element={<AValiderPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/echeances" element={<ObligationsPage />} />
        <Route path="/signalements" element={<SignalementsPage />} />
        <Route path="/releves" element={<RelevesPage />} />
        <Route path="/demandes" element={<DemandesPage />} />
        <Route path="/vigilance" element={<VigilancePage />} />
        <Route path="/planning" element={<PlanningPage />} />
        <Route path="/tableau-de-bord" element={<TableauDeBordPage />} />
        <Route path="/missions" element={<MissionsPage />} />
        <Route path="/missions/:id" element={<MissionDetailPage />} />
        <Route path="/interimaires" element={<InterimairesPage />} />
        <Route path="/interimaires/:id" element={<InterimaireDetailPage />} />
        <Route path="/candidats" element={<CandidatsPage />} />
        <Route path="/candidats/:id" element={<CandidatDetailPage />} />
        <Route path="/entreprises" element={<EntreprisesPage />} />
        <Route path="/entreprises/:id" element={<EntrepriseDetailPage />} />
        <Route path="/perimetres" element={<PerimetresPage />} />
        <Route path="/perimetres/:id" element={<PerimetreDetailPage />} />
        <Route path="/envois" element={<EnvoisPage />} />
        <Route path="/conformite" element={<ConformitePage />} />
        <Route path="/utilisateurs" element={<UtilisateursPage />} />
        <Route path="/parametres" element={<ParametresPage />} />
        <Route path="/experience" element={<ExperiencePage />} />
        <Route path="*" element={<p>Page introuvable.</p>} />
      </Route>
    </Routes>
  )
}
