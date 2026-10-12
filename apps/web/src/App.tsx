import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ConformitePage } from './features/conformite/ConformitePage'
import { EnvoisPage } from './features/envois/EnvoisPage'
import { InterimaireDetailPage } from './features/interimaires/InterimaireDetailPage'
import { InterimairesPage } from './features/interimaires/InterimairesPage'
import { AValiderPage } from './features/missions/AValiderPage'
import { MessagesPage } from './features/messages/MessagesPage'
import { MissionDetailPage } from './features/missions/MissionDetailPage'
import { MissionsPage } from './features/missions/MissionsPage'
import { PerimetreDetailPage } from './features/perimetres/PerimetreDetailPage'
import { PerimetresPage } from './features/perimetres/PerimetresPage'

/** Routes de l'application. Ajouter un écran = ajouter une route ici et une entrée dans Layout. */
export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/a-valider" replace />} />
        <Route path="/a-valider" element={<AValiderPage />} />
        <Route path="/missions" element={<MissionsPage />} />
        <Route path="/missions/:id" element={<MissionDetailPage />} />
        <Route path="/interimaires" element={<InterimairesPage />} />
        <Route path="/interimaires/:id" element={<InterimaireDetailPage />} />
        <Route path="/perimetres" element={<PerimetresPage />} />
        <Route path="/perimetres/:id" element={<PerimetreDetailPage />} />
        <Route path="/envois" element={<EnvoisPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/conformite" element={<ConformitePage />} />
        <Route path="*" element={<p>Page introuvable.</p>} />
      </Route>
    </Routes>
  )
}
