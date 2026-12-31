import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CharacterProvider } from '../features/character'
import { setResourceListState } from '../features/resources/resourceListState'
import ring from '../features/resources/queries/fixtures/item-adversion.json'
import set from '../features/resources/queries/fixtures/set-adherent-of-the-mists-set-heroic.json'
import rings from '../features/resources/queries/fixtures/items-match-adversion-set-tier.json'
import { createAppRouter, router } from '../router'
import { ResourcesView } from './lazyRouteViews'

const routes = Object.values(router.routesByPath)
const pages = routes.filter((route) => route.options.component === ResourcesView)

it('marks exactly the routes that render ResourcesView', () => {
  expect(pages.length).toBeGreaterThan(0)
  for (const route of routes) {
    expect(!!route.options.staticData?.shouldShowResources, route.fullPath).toBe(
      route.options.component === ResourcesView,
    )
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function openPage(path: string): Promise<typeof router.history> {
  vi.stubGlobal('innerWidth', 1440)
  const captures: Record<string, unknown> = {
    '/v1/items': rings,
    ['/v1/items/' + ring.slug]: ring,
    ['/v1/sets/' + set.slug]: set,
  }
  vi.stubGlobal('fetch', async (input: string) => Response.json(captures[new URL(input).pathname]))
  setResourceListState('items', { searchQuery: 'saved' })
  const history = createMemoryHistory({ initialEntries: [path + '?q=linked'] })
  const app = createAppRouter(history)
  await app.load()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CharacterProvider>
        <RouterProvider router={app} />
      </CharacterProvider>
    </QueryClientProvider>,
  )
  return history
}

const spellings = pages.flatMap(({ fullPath }) => {
  const path = fullPath.replace('$category', 'items').replace('$slug', ring.slug)
  return [
    ...new Set([
      path,
      path + '/',
      path.replace('resources', 'Resources'),
      path.replace('items', 'Items'),
      path.replace('items', 'nonsense'),
    ]),
  ]
})

it.each(spellings)('reads the link and writes edits at %s', async (path) => {
  const history = await openPage(path)
  expect(await screen.findByRole('searchbox', { name: 'Search items' })).toHaveValue('linked')
  fireEvent.click(screen.getByRole('button', { name: 'Rare only' }))
  expect(history.location.href).toBe(path.replace(/\/$/, '') + '?rare=true&q=linked')
})

it('settles a trailing slash on a mounted list before the next edit', async () => {
  const history = await openPage('/resources/items')
  const search = await screen.findByRole('searchbox', { name: 'Search items' })
  expect(search).toHaveValue('linked')
  await act(() => history.push('/resources/?q=next'))
  expect(await screen.findByRole('searchbox', { name: 'Search items' })).toHaveValue('next')
  fireEvent.click(screen.getByRole('button', { name: 'Rare only' }))
  expect(history.location.href).toBe('/resources?rare=true&q=next')
})

it.each(['/resources/feats', '/resources/items/a/b'])(
  'leaves %s outside the item list',
  async (path) => {
    const history = await openPage(path)
    if (path === '/resources/feats')
      await screen.findByRole('tab', { name: 'Feats', selected: true })
    else await screen.findByRole('heading', { name: 'Page not found' })
    expect(history.location.href).toBe(path + '?q=linked')
    expect(history.location.state.listVisitId).toBeUndefined()
  },
)
