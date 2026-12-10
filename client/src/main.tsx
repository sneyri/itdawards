import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/pirata-one/400.css'
import '@fontsource/cormorant-garamond/400.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/700.css'
import '@fontsource/cormorant-garamond/400-italic.css'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource/manrope/400.css'
import '@fontsource/manrope/500.css'
import '@fontsource/manrope/600.css'
import '@fontsource/manrope/700.css'
import '@fontsource/manrope/800.css'
import './styles.css'
import './integration.css'
import './ceremony.css'
import App from './App'
import { primePage } from './lib/pageModules'
import { ToastProvider } from './context/ToastContext'
import { primeAwards, VotesProvider } from './context/VotesContext'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

if (window.location.pathname === '/') {
  const nomination = window.location.hash.match(/^#nomination\/(\d+)$/)
  if (nomination) window.history.replaceState(null, '', `/nominations/${nomination[1]}`)
}

primeAwards(window.location.pathname)
primePage(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <VotesProvider>
          <App />
        </VotesProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)
