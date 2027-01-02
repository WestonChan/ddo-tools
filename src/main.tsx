import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { ErrorBoundary } from 'react-error-boundary'
import { QueryClientProvider } from '@tanstack/react-query'
import { ErrorScreen } from './components'
import { CharacterProvider } from './features/character'
import { router } from './router'
import { captureBoundaryError, initializeSentry, reportAnswererToSentry } from './lib/sentry'
import { persistNormalizedAccent, restoreAccent } from './lib/accent'
import {
  answerFromServer,
  chooseAnswerSource,
  shouldRetryQuery,
  startAnswerSource,
} from './lib/api'
import { chooseCopySource } from './lib/browserCopy/copySource'
import { CopyQueryClient } from './lib/browserCopy/CopyQueryClient'
import { loadAppFonts } from './lib/appFonts'
import { reloadOnStaleChunk } from './lib/staleChunkReload'
import { StartupFontGate } from './app/StartupFontGate'
import './index.css'
import './components/SharedControlFocus.css'

initializeSentry()
reloadOnStaleChunk()
restoreAccent()
persistNormalizedAccent()
const fontsReady = loadAppFonts()

const queryClient = new CopyQueryClient({
  defaultOptions: {
    queries: {
      networkMode: import.meta.env.VITE_API_URL ? 'online' : 'always',
      staleTime: Infinity,
      refetchOnWindowFocus: false,
      retry: shouldRetryQuery,
    },
  },
})

if (import.meta.env.VITE_API_URL) {
  chooseAnswerSource(() => answerFromServer)
} else {
  chooseCopySource(queryClient)
  void fontsReady.finally(startAnswerSource)
}

reportAnswererToSentry()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary
      onError={captureBoundaryError}
      fallbackRender={(props) => (
        <ErrorScreen
          {...props}
          heading="DDO Tools hit a snag"
          hint="Your character data is safe in your browser."
          issueLabels="runtime"
          actions={
            <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
              Reload
            </button>
          }
        />
      )}
    >
      <QueryClientProvider client={queryClient}>
        <CharacterProvider>
          <StartupFontGate fontsReady={fontsReady}>
            <RouterProvider router={router} />
          </StartupFontGate>
        </CharacterProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)
