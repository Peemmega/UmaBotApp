import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import './index.css'
import App from './App.jsx'
import './styles/academyUi.css'
import './styles/density.css'
import './styles/profileModals.css'
import './styles/charactersRedesign.css'
import './styles/skillsRedesign.css'
import './styles/mailRaceDetailPolish.css'

import { setupDiscordDeepLink } from "./services/discordAuth";

setupDiscordDeepLink();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>
)
