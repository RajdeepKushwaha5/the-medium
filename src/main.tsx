import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './app/theme.css'
import App from './app/App.tsx'
import { ErrorBoundary } from './app/ErrorBoundary.tsx'
import { hydrateWithTimeout, profileStore } from './profile/profileStore.ts'

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('Root element not found')
const root = createRoot(rootEl)

// Load the saved profile (settings, speaker details, calibration) before the first screen, so the
// board never flashes its defaults. After 1.5 s the app starts anyway and the profile fills in
// when it arrives, without overwriting anything changed in the meantime.
void hydrateWithTimeout(profileStore).then(() => {
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
})
