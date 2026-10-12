import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { EnvoisPage } from './features/envois/EnvoisPage'
import { PerimetreDetailPage } from './features/perimetres/PerimetreDetailPage'
import { PerimetresPage } from './features/perimetres/PerimetresPage'

/** Routes de l'application. Ajouter un écran = ajouter une route ici et une entrée dans Layout. */
export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/perimetres" replace />} />
        <Route path="/perimetres" element={<PerimetresPage />} />
        <Route path="/perimetres/:id" element={<PerimetreDetailPage />} />
        <Route path="/envois" element={<EnvoisPage />} />
        <Route path="*" element={<p>Page introuvable.</p>} />
      </Route>
    </Routes>
  )
}
