import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/jetbrains-mono/400.css'
// Couleurs, espacements et thème clair/sombre : source unique partagée avec la charte et les maquettes.
import '../../../brand/tokens.css'
import './styles/vyra.css'
import './styles/app.css'
import './styles/relief.css'
import './styles/accessibilite.css'
import './styles/lancement.css'
import './styles/planning.css'
import './styles/fond.css'
import './styles/confort.css'
import './styles/espace.css'
import './styles/saison.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { App } from './App'
import { EcranLancement } from './components/EcranLancement'
import { initialiserAccessibilite } from './session/accessibilite'
import { initialiserFond } from './session/fond'
import { initialiserRelief } from './session/relief'
import { initialiserTheme } from './session/theme'

initialiserTheme()
initialiserRelief()
initialiserAccessibilite()
initialiserFond()

// Routeur « avec données » : c'est lui qui sait animer les changements de page (View Transitions).
const routeur = createBrowserRouter([{ path: '*', element: <App /> }])

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <RouterProvider router={routeur} />
    <EcranLancement />
  </StrictMode>,
)
