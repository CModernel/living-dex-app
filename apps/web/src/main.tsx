import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { isInstalledApp } from './lib/pwa'

// 3.94: lets the CSS leave room for the phone's status bar.
document.documentElement.classList.toggle('standalone', isInstalledApp())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
