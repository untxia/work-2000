import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/jetbrains-mono/400.css'
// Couleurs, espacements et thème clair/sombre : source unique partagée avec la charte et les maquettes.
import '../../../brand/tokens.css'
import './styles/app.css'
import './styles/relief.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { initialiserRelief } from './session/relief'
import { initialiserTheme } from './session/theme'

initialiserTheme()
initialiserRelief()

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
