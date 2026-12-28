import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { RouterProvider, createMemoryHistory } from '@tanstack/react-router'
import { CharacterProvider } from '../features/character'
import { BUILD_PLAN_SECTIONS } from '../features/build'
import { createAppRouter, router as appRouter } from '../router'

function renderApp(initialPath = '/build-plan'): {
  unmount: () => void
  router: ReturnType<typeof createAppRouter>
} {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [initialPath] }))
  const { unmount } = render(
    <CharacterProvider>
      <RouterProvider router={router} />
    </CharacterProvider>,
  )
  return { unmount, router }
}

const PATHS_WITH_STATIC_DATA = Object.values(appRouter.routesByPath)
  .filter((route) => route.options.staticData)
  .map((route) => route.fullPath)

const [firstBuildPlanSection] = BUILD_PLAN_SECTIONS

describe('App', () => {
  it('renders the rail and the Build plan sections on /build-plan', async () => {
    renderApp()
    expect(
      await screen.findByRole('heading', { name: firstBuildPlanSection.label }),
    ).toBeInTheDocument()
    const interactiveElements = [...screen.getAllByRole('button'), ...screen.getAllByRole('link')]
    expect(interactiveElements.length).toBeGreaterThanOrEqual(5)
  })

  it('renders the stats panel on build-plan view', async () => {
    renderApp()
    const statsPanel = await screen.findByRole('complementary', { name: 'Stats' })
    expect(
      within(statsPanel).getByRole('tab', { name: 'Stats', selected: true }),
    ).toBeInTheDocument()
  })

  describe('arriving on a Build plan section link', () => {
    const scrollIntoViewMock = vi.fn()
    const originalScrollIntoView = Element.prototype.scrollIntoView
    beforeEach(() => {
      scrollIntoViewMock.mockClear()
      Element.prototype.scrollIntoView = scrollIntoViewMock
    })
    afterEach(() => {
      Element.prototype.scrollIntoView = originalScrollIntoView
    })

    it('scrolls to the section header and marks its rail sub-item current', async () => {
      const skillsSection = BUILD_PLAN_SECTIONS.find((section) => section.id === 'skills')!
      localStorage.setItem('ddo-nav-bar-expanded:/build-plan', 'true')
      renderApp(`/build-plan#${skillsSection.id}`)

      await waitFor(() =>
        expect(scrollIntoViewMock.mock.contexts).toContain(
          document.getElementById(skillsSection.id),
        ),
      )
      expect(document.getElementById(skillsSection.id)).toHaveTextContent(skillsSection.label)
      expect(screen.getByRole('link', { name: skillsSection.label })).toHaveAttribute(
        'aria-current',
        'page',
      )
      expect(screen.getByRole('link', { name: firstBuildPlanSection.label })).not.toHaveAttribute(
        'aria-current',
      )
    })
  })

  it.each(PATHS_WITH_STATIC_DATA)(
    'shows the plain not-found page on arrival at an unknown child of %s',
    async (path) => {
      renderApp(`${path}/missing`)
      await screen.findByRole('heading', { name: 'Page not found' })
      expect.soft(document.querySelector('.app')).toHaveClass('app--no-stats')
      expect.soft(screen.queryByRole('complementary', { name: 'Stats' })).toBeNull()
      expect.soft(document.querySelector('.app-nav-bar')).toHaveClass('expanded')
    },
  )

  it.each(PATHS_WITH_STATIC_DATA)(
    'uses the shared rail choice on an unknown child and restores the layout on return to %s',
    async (path) => {
      const { router } = renderApp('/settings')
      await userEvent.click(await screen.findByRole('button', { name: 'Collapse' }))
      expect(screen.getByRole('button', { name: 'Expand' })).toBeInTheDocument()

      await act(() => router.navigate({ to: path }))
      await screen.findByRole('complementary', { name: 'Stats' })
      await userEvent.click(screen.getByRole('button', { name: 'Expand' }))
      expect(screen.getByRole('button', { name: 'Collapse' })).toBeInTheDocument()

      await act(() => router.navigate({ to: `${path}/missing/child` }))
      await screen.findByRole('heading', { name: 'Page not found' })
      expect.soft(screen.queryByRole('complementary', { name: 'Stats' })).toBeNull()
      expect.soft(document.querySelector('.app-nav-bar')).not.toHaveClass('expanded')

      act(() => router.history.back())
      await waitFor(() => expect(router.state.resolvedLocation?.pathname).toBe(path))
      await screen.findByRole('complementary', { name: 'Stats' })
      expect(screen.queryByRole('heading', { name: 'Page not found' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Collapse' })).toBeInTheDocument()
    },
  )

  it('shows the stats panel on the build-plan, overview and gear views only', async () => {
    for (const [path, shouldShowStatsPanel] of [
      ['/build-plan', true],
      ['/overview', true],
      ['/gear', true],
      ['/characters', false],
      ['/settings', false],
    ] as const) {
      const { unmount } = renderApp(path)
      await screen.findByRole('link', { name: 'Gear' })
      await waitFor(() =>
        expect(!!screen.queryByRole('complementary', { name: 'Stats' })).toBe(shouldShowStatsPanel),
      )
      unmount()
    }
  })
})
