import { Suspense, lazy, type JSX } from 'react'
import { Outlet, useLocation, useMatches } from '@tanstack/react-router'
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary'
import AppNavBar from './AppNavBar'
import type { BuildWarning } from './buildWarnings'
import { GameDataDownloadLine } from './GameDataDownloadLine'
import { useNavBarExpansion } from './navBarExpansion'
import { ErrorScreen, HoverCardProvider } from '../components'
import { useIsAnyModalActive, useAccentColoredFavicon, useMediaQuery, useTheme } from '../hooks'
import { captureBoundaryError } from '../lib/sentry'
import './App.css'

const buildWarnings: BuildWarning[] = []

const StatsPanel = lazy(async () => {
  const { StatsPanel } = await import('../features/character/lazyViews')
  return { default: StatsPanel }
})

const ViewCrashScreen = (props: FallbackProps): JSX.Element => (
  <ErrorScreen
    {...props}
    heading="This view crashed"
    issueLabels="runtime"
    actions={({ resetErrorBoundary }) => (
      <button type="button" className="btn-primary" onClick={resetErrorBoundary}>
        Try again
      </button>
    )}
  />
)

function AppLayout(): JSX.Element {
  useAccentColoredFavicon()
  useTheme()
  const isNarrowWindow = useMediaQuery('(max-width: 899px)')
  const { isNavBarExpanded, setIsNavBarExpanded } = useNavBarExpansion(isNarrowWindow)

  const isMobileViewport = useMediaQuery('(max-width: 599px)')
  const isNavBarOverlayOpen = isNavBarExpanded && isMobileViewport

  const matches = useMatches()
  const isStatsPanelRoute = matches.some((match) => match.staticData.shouldShowStatsPanel)
  const shouldShowStatsPanel = isStatsPanelRoute && !isNarrowWindow
  const { pathname } = useLocation()

  const isAnyModalOpen = useIsAnyModalActive()
  const isInertBehindModal = isAnyModalOpen || undefined
  const isInertBehindNavBarOverlay = isNavBarOverlayOpen || undefined

  return (
    <HoverCardProvider>
      <div className="app-shell">
        <GameDataDownloadLine />
        <div
          className={`app${isNavBarExpanded ? '' : ' app--nav-bar-collapsed'}${shouldShowStatsPanel ? '' : ' app--no-stats'}`}
        >
          <AppNavBar
            isExpanded={isNavBarExpanded}
            onToggleExpanded={() => setIsNavBarExpanded(!isNavBarExpanded)}
            onCollapse={() => setIsNavBarExpanded(false)}
            warnings={buildWarnings}
            isFullscreenOverlay={isNavBarOverlayOpen}
            inert={isInertBehindModal}
          />

          <div className="app-content focus-ring-proxy" inert={isInertBehindNavBarOverlay}>
            <ErrorBoundary
              FallbackComponent={ViewCrashScreen}
              onError={captureBoundaryError}
              resetKeys={[pathname]}
            >
              <Outlet />
            </ErrorBoundary>
          </div>

          {shouldShowStatsPanel && (
            <Suspense fallback={null}>
              <StatsPanel />
            </Suspense>
          )}
        </div>
      </div>
    </HoverCardProvider>
  )
}

export default AppLayout
