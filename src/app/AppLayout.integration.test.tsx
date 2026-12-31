import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as Sentry from '@sentry/react'
import { RouterProvider, createMemoryHistory } from '@tanstack/react-router'
import { CharacterProvider } from '../features/character'
import { APP_PATHS } from '../appPaths'
import { createAppRouter } from '../router'
import { installMatchMedia, restoreMatchMedia, type MatchMediaStub } from '../test/matchMediaStub'
import { resetThemeForTests } from '../hooks/useTheme'
import { resetPersistedStateForTests } from '../lib/persistedState'

vi.mock('./lazyRouteViews', async (importActual) => {
  const actual = await importActual<typeof import('./lazyRouteViews')>()
  return {
    ...actual,
    BuildPlanView: function ThrowingView(): never {
      throw new Error('view-crash-for-test')
    },
  }
})

let consoleErrorSpy: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  consoleErrorSpy.mockRestore()
})

function renderAppWithUnmount(initialPath = '/build-plan'): { unmount: () => void } {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [initialPath] }))
  return render(
    <CharacterProvider>
      <RouterProvider router={router} />
    </CharacterProvider>,
  )
}

function renderApp(initialPath = '/build-plan'): void {
  renderAppWithUnmount(initialPath)
}

describe('AppLayout error boundaries', () => {
  it('offers the shared ring on the keyboard-scrollable layout region', async () => {
    renderApp('/build-plan')
    await screen.findByRole('heading', { level: 1, name: 'This view crashed' })
    expect(document.querySelector('.app-content')).toHaveClass('focus-ring-proxy')
    expect(document.querySelector('.app-content')).not.toHaveAttribute('tabindex', '-1')
  })

  it('renders ErrorScreen inside the Outlet when a view crashes', async () => {
    renderApp('/build-plan')
    await screen.findByRole('heading', { level: 1, name: 'This view crashed' })
    expect(screen.getByText('view-crash-for-test')).toBeInTheDocument()
  })

  it('keeps the rail interactive when a view crashes', async () => {
    renderApp('/build-plan')
    await screen.findByRole('heading', { level: 1, name: 'This view crashed' })
    expect(document.querySelector('.app-nav-bar')).not.toHaveAttribute('inert')
    expect(screen.getByRole('button', { name: /^Warnings/ })).toBeInTheDocument()
  })

  it('captures the view-crash error to Sentry with the React component stack', async () => {
    const captureExceptionSpy = vi.mocked(Sentry.captureException)
    captureExceptionSpy.mockClear()
    renderApp('/build-plan')
    await screen.findByRole('heading', { level: 1, name: 'This view crashed' })
    expect(captureExceptionSpy).toHaveBeenCalled()
    const [exception, captureContext] = captureExceptionSpy.mock.calls[0]
    expect(exception).toBeInstanceOf(Error)
    expect((exception as Error).message).toBe('view-crash-for-test')
    const componentStack = (
      captureContext as { contexts?: { react?: { componentStack?: string } } }
    )?.contexts?.react?.componentStack
    expect(componentStack).toBeTypeOf('string')
  })
})

const originalWindowWidth = window.innerWidth

function setViewportWidth(width: number): MatchMediaStub {
  Object.defineProperty(window, 'innerWidth', {
    value: width,
    writable: true,
    configurable: true,
  })
  return installMatchMedia((query) => {
    const maximumWidthPx = Number(/max-width:\s*(\d+)px/.exec(query)?.[1] ?? Number.NaN)
    return width <= maximumWidthPx
  })
}

function restoreViewportWidth(): void {
  restoreMatchMedia()
  Object.defineProperty(window, 'innerWidth', {
    value: originalWindowWidth,
    writable: true,
    configurable: true,
  })
}

describe('AppLayout stats panel', () => {
  afterEach(restoreViewportWidth)

  it('hides the stats panel on /build-plan below 900px', async () => {
    setViewportWidth(800)
    renderApp('/build-plan')
    await screen.findByRole('heading', { level: 1, name: 'This view crashed' })
    expect(document.querySelector('.stats-panel')).toBeNull()
    expect(document.querySelector('.app')).toHaveClass('app--no-stats')
  })

  it('shows the stats panel on /build-plan at 1200px', async () => {
    setViewportWidth(1200)
    renderApp('/build-plan')
    await screen.findByRole('heading', { level: 1, name: 'This view crashed' })
    await waitFor(() => expect(document.querySelector('.stats-panel')).toBeInTheDocument())
    expect(document.querySelector('.app')).not.toHaveClass('app--no-stats')
  })
})

describe('AppLayout mobile nav overlay', () => {
  function expandNavBar(): Promise<void> {
    const toggle = document.querySelector('.nav-bar-collapse-btn')
    if (!(toggle instanceof HTMLElement)) throw new Error('nav bar toggle not found')
    return userEvent.click(toggle)
  }

  afterEach(restoreViewportWidth)

  it('inerts the content but not the rail while the overlay is open', async () => {
    setViewportWidth(500)
    localStorage.setItem('ddo-nav-bar-expanded', 'false')
    renderApp('/build-plan')
    await screen.findByRole('heading', { level: 1, name: 'This view crashed' })

    await expandNavBar()

    expect(document.querySelector('.app-content')).toHaveAttribute('inert')
    expect(document.querySelector('.app-nav-bar')).not.toHaveAttribute('inert')
  })

  it('collapses the overlay on Escape and lifts every inert', async () => {
    setViewportWidth(500)
    localStorage.setItem('ddo-nav-bar-expanded', 'false')
    renderApp('/build-plan')
    await screen.findByRole('heading', { level: 1, name: 'This view crashed' })
    await expandNavBar()
    expect(document.querySelector('.app-nav-bar')).toHaveClass('expanded')

    await userEvent.keyboard('{Escape}')

    expect(document.querySelector('.app-nav-bar')).not.toHaveClass('expanded')
    expect(document.querySelector('.app-content')).not.toHaveAttribute('inert')
    expect(document.querySelector('.app-nav-bar')).not.toHaveAttribute('inert')
  })

  it('drops the overlay when the viewport grows past the breakpoint, keeping the nav expanded', async () => {
    const matchMediaStub = setViewportWidth(500)
    localStorage.setItem('ddo-nav-bar-expanded', 'false')
    renderApp('/build-plan')
    await screen.findByRole('heading', { level: 1, name: 'This view crashed' })
    await expandNavBar()
    expect(document.querySelector('.app-content')).toHaveAttribute('inert')

    act(() => matchMediaStub.emitChange('(max-width: 599px)', false))

    expect(document.querySelector('.app-nav-bar')).toHaveClass('expanded')
    expect(document.querySelector('.app-content')).not.toHaveAttribute('inert')
    expect(document.querySelector('.app-nav-bar')).not.toHaveAttribute('inert')
  })

  it('leaves an expanded desktop nav bar as ordinary inline chrome', async () => {
    setViewportWidth(1200)
    localStorage.setItem('ddo-nav-bar-expanded:/build-plan', 'true')
    renderApp('/build-plan')
    await screen.findByRole('heading', { level: 1, name: 'This view crashed' })
    expect(document.querySelector('.app-nav-bar')).toHaveClass('expanded')

    expect(document.querySelector('.app-content')).not.toHaveAttribute('inert')
    expect(document.querySelector('.stats-panel')).not.toHaveAttribute('inert')
    expect(document.querySelector('.app-nav-bar')).not.toHaveAttribute('inert')
  })
})

async function renderSettledApp(initialPath: string): Promise<{
  router: ReturnType<typeof createAppRouter>
  unmount: () => void
}> {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [initialPath] }))
  await router.load()
  const { unmount } = render(
    <CharacterProvider>
      <RouterProvider router={router} />
    </CharacterProvider>,
  )
  await screen.findByRole('navigation', { name: 'Main' })
  return { router, unmount }
}

function navBar(): Element {
  const rail = document.querySelector('.app-nav-bar')
  if (!rail) throw new Error('nav bar not found')
  return rail
}

async function toggleNavBar(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: /^(Collapse|Expand)$/ }))
}

async function openPage(router: ReturnType<typeof createAppRouter>, path: string): Promise<void> {
  await act(() => router.navigate({ to: path }))
  await waitFor(() => expect(router.state.resolvedLocation?.pathname).toBe(path))
}

const PATHS_STARTING_COLLAPSED = ['/overview', '/build-plan', '/gear']
const VISITABLE_PATHS = [
  '/',
  '/no-such-page',
  ...APP_PATHS.map(
    (path) => `/${path.replace('$category', 'items').replace('$slug', 'test-item')}`,
  ),
]

describe('AppLayout nav bar persistence', () => {
  beforeEach(() => {
    setViewportWidth(1200)
  })
  afterEach(restoreViewportWidth)

  describe.each(VISITABLE_PATHS)('on %s', (path) => {
    beforeEach(async () => {
      await renderSettledApp(path)
    })
    it('starts the rail collapsed only on a build page', () => {
      expect(navBar().classList.contains('expanded')).toBe(!PATHS_STARTING_COLLAPSED.includes(path))
    })
  })

  it('falls back to each page’s start for a stored value that is not a boolean', async () => {
    localStorage.setItem('ddo-nav-bar-expanded', '0')
    localStorage.setItem('ddo-nav-bar-expanded:/gear', '1')
    const { router } = await renderSettledApp('/settings')
    expect(navBar()).toHaveClass('expanded')
    await openPage(router, '/gear')
    expect(navBar()).not.toHaveClass('expanded')
  })

  it('stays collapsed after a reload and stores the bare text false', async () => {
    const { unmount } = await renderSettledApp('/settings')
    await toggleNavBar()
    expect(navBar()).not.toHaveClass('expanded')
    expect(localStorage.getItem('ddo-nav-bar-expanded')).toBe('false')

    unmount()
    resetPersistedStateForTests()
    await renderSettledApp('/settings')
    expect(navBar()).not.toHaveClass('expanded')
  })

  it.each(PATHS_STARTING_COLLAPSED)(
    'keeps the rail open on %s alone once opened there, also after a reload',
    async (openedPath) => {
      const { router, unmount } = await renderSettledApp(openedPath)
      await toggleNavBar()
      expect(navBar()).toHaveClass('expanded')

      for (const otherPath of PATHS_STARTING_COLLAPSED.filter((path) => path !== openedPath)) {
        await openPage(router, otherPath)
        expect(navBar()).not.toHaveClass('expanded')
      }

      unmount()
      resetPersistedStateForTests()
      const reloaded = await renderSettledApp(openedPath)
      expect(navBar()).toHaveClass('expanded')

      await toggleNavBar()
      await openPage(reloaded.router, '/settings')
      expect(navBar()).toHaveClass('expanded')
      await openPage(reloaded.router, openedPath)
      expect(navBar()).not.toHaveClass('expanded')
    },
  )

  it('shares one choice between the pages that start expanded', async () => {
    const { router } = await renderSettledApp('/settings')
    await toggleNavBar()
    await openPage(router, '/characters')
    expect(navBar()).not.toHaveClass('expanded')
  })

  it('starts collapsed on every page in a narrow window, whatever was stored', async () => {
    setViewportWidth(800)
    localStorage.setItem('ddo-nav-bar-expanded', 'true')
    localStorage.setItem('ddo-nav-bar-expanded:/gear', 'true')
    const { router } = await renderSettledApp('/settings')
    expect(navBar()).not.toHaveClass('expanded')
    await openPage(router, '/gear')
    expect(navBar()).not.toHaveClass('expanded')
  })

  it.each([500, 800])(
    'closes a rail opened in a %ipx window on leaving for a page with its own choice',
    async (width) => {
      setViewportWidth(width)
      const { router } = await renderSettledApp('/gear')
      await toggleNavBar()
      expect(navBar()).toHaveClass('expanded')
      await openPage(router, '/characters')
      expect(navBar()).not.toHaveClass('expanded')
      await openPage(router, '/gear')
      expect(navBar()).not.toHaveClass('expanded')
    },
  )

  it('collapses again each time the window narrows', async () => {
    const matchMediaStub = setViewportWidth(800)
    await renderSettledApp('/settings')
    await toggleNavBar()
    expect(navBar()).toHaveClass('expanded')
    act(() => matchMediaStub.emitChange('(max-width: 899px)', false))
    expect(navBar()).toHaveClass('expanded')
    act(() => matchMediaStub.emitChange('(max-width: 899px)', true))
    expect(navBar()).not.toHaveClass('expanded')
  })
})

describe('AppLayout system theme', () => {
  const PREFERS_LIGHT_QUERY = '(prefers-color-scheme: light)'

  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('theme', 'system')
    resetThemeForTests()
  })
  afterEach(() => {
    restoreMatchMedia()
    resetThemeForTests()
  })

  it('follows an OS color scheme change on a page that does not read the theme', async () => {
    const matchMediaStub = installMatchMedia(false)
    renderApp('/')
    await screen.findByRole('navigation', { name: 'Main' })
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')

    act(() => matchMediaStub.emitChange(PREFERS_LIGHT_QUERY, true))

    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  })
})
