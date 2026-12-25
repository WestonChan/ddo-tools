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
  type AnswerSource,
} from './lib/api'
import { CopyQueryClient } from './lib/browserCopy/CopyQueryClient'
import { errorText } from './lib/browserCopy/copyProblems'
import { reportAnswerer } from './lib/browserCopy/copyReport'
import { loadAppFonts } from './lib/appFonts'
import { reloadOnStaleChunk } from './lib/staleChunkReload'
import { StartupFontGate } from './app/StartupFontGate'
import './index.css'
import './components/SharedControlFocus.css'

initializeSentry()
reportAnswererToSentry()
reloadOnStaleChunk()
restoreAccent()
persistNormalizedAccent()
const fontsReady = loadAppFonts()

const queryClient = new CopyQueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      refetchOnWindowFocus: false,
      retry: shouldRetryQuery,
    },
  },
})

async function startCopySource(): Promise<AnswerSource> {
  try {
    const { startBrowserCopy } = await import('./lib/browserCopy/startBrowserCopy')
    return await startBrowserCopy({
      answerWithoutCopy: answerFromServer,
      onCopyLost: () => void queryClient.resetQueries(),
    })
  } catch (error) {
    reportAnswerer({ kind: 'server', problem: 'code-not-loaded', detail: errorText(error) })
    return answerFromServer
  }
}

if (!import.meta.env.VITE_API_URL) {
  chooseAnswerSource(startCopySource)
  void fontsReady.finally(startAnswerSource)
}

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
