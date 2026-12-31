import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import type { JSX } from 'react'
import { slugFromPathSegment } from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import capturedTwoSetItemResponse from '../queries/fixtures/item-barbettes-bracers.json'
import capturedCaptainSetResponse from '../queries/fixtures/set-captains-set.json'
import capturedDevilSetResponse from '../queries/fixtures/set-the-devils-handiwork.json'
import { ItemHoverContent } from './detail/ResourceHoverCards'
import { render } from '../../../test/renderWithQueryClient'
import { ResourceDetailPane } from './ResourceDetailPane'
import capturedItemResponse from '../queries/fixtures/item-stolen-necklace-level-25.json'
import capturedLegacyItem from '../queries/fixtures/item-legendary-bracers-of-the-demons-consort.json'
import capturedLegacySet from '../queries/fixtures/set-the-legendary-deserts-starless-nights.json'
import { renderWithRouter } from '../../../test/renderWithRouter'
import { resourcePath } from '../../../lib/resourcePaths'

const capturedTwoSetItem = apiFixture(capturedTwoSetItemResponse)
const capturedCaptainSet = apiFixture(capturedCaptainSetResponse)
const capturedDevilSet = apiFixture(capturedDevilSetResponse)
const capturedItem = apiFixture(capturedItemResponse)

const navigateMock = vi.fn()
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => navigateMock,
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  navigateMock.mockReset()
})

function CanonicalItemPane(): JSX.Element {
  const params = useParams({ strict: false })
  const slug = slugFromPathSegment(params.slug ?? '')!
  return (
    <ResourceDetailPane
      resourceInUrl={{ category: 'items', slug }}
      pickerCategory="items"
      focusItemSlug={slug}
    />
  )
}

it.each(['6263613332164767', 'former-bracers'])(
  'canonicalizes %s while naming and focusing its entry with one history entry',
  async (segment) => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
      const path = new URL(String(request)).pathname
      return new Response(
        JSON.stringify(path.startsWith('/v1/items/') ? capturedLegacyItem : capturedLegacySet),
      )
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { router } = renderWithRouter(
      <QueryClientProvider client={client}>
        <CanonicalItemPane />
      </QueryClientProvider>,
      resourcePath('items', slugFromPathSegment(segment)!),
    )
    navigateMock.mockImplementation((options) => router.navigate(options))
    const heading = await screen.findByRole('heading', { name: capturedLegacyItem.name })
    await waitFor(() =>
      expect(router.history.location.pathname).toBe(
        resourcePath('items', slugFromPathSegment(capturedLegacyItem.slug)!),
      ),
    )
    expect(router.history.length).toBe(1)
    expect(heading).toHaveFocus()
    expect(screen.getByRole('navigation', { name: 'Detail breadcrumb' })).toHaveTextContent(
      capturedLegacyItem.name,
    )
    expect(
      fetchMock.mock.calls.filter(([request]) =>
        new URL(String(request)).pathname.startsWith('/v1/items/'),
      ),
    ).toHaveLength(1)
    client.clear()
  },
)

function renderItemDetail(): void {
  render(
    <ResourceDetailPane
      resourceInUrl={{ category: 'items', slug: slugFromPathSegment('test-7716')! }}
      pickerCategory="items"
    />,
  )
}

it('reports no item while the first item loads or is missing', async () => {
  const { capturedRejection, capturedRequest } = await import('../../../test/capturedAnswer')
  const missing = 'src/lib/api/fixtures/missing-item.json'
  const slug = slugFromPathSegment(capturedRequest(missing).path.split('/').at(-1)!)!
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => capturedRejection(missing))
  const itemShownRef = { current: true }
  render(
    <ResourceDetailPane
      resourceInUrl={{ category: 'items', slug }}
      pickerCategory="items"
      itemShownRef={itemShownRef}
    />,
  )
  expect(screen.getByText('Loading…')).toBeInTheDocument()
  expect(itemShownRef.current).toBe(false)
  await screen.findByText(/was not found/)
  expect(itemShownRef.current).toBe(false)
})

it('reports a loaded item and keeps it open while the next item in the trail loads', async () => {
  const { HoverCardProvider } = await import('../../../components')
  const itemShownRef = { current: false }
  const responses: Record<string, unknown> = {
    [`/v1/items/${capturedTwoSetItem.slug}`]: capturedTwoSetItem,
    [`/v1/sets/${capturedCaptainSet.slug}`]: capturedCaptainSet,
    [`/v1/sets/${capturedDevilSet.slug}`]: capturedDevilSet,
  }
  const nextItem = capturedCaptainSet.items.find((item) => item.slug !== capturedTwoSetItem.slug)!
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
    const path = new URL(String(request)).pathname
    if (path === '/v1/items/' + nextItem.slug) return new Promise<Response>(() => {})
    return Response.json(responses[path])
  })
  const { unmount } = render(
    <HoverCardProvider>
      <ResourceDetailPane
        resourceInUrl={{ category: 'items', slug: capturedTwoSetItem.slug }}
        pickerCategory="items"
        itemShownRef={itemShownRef}
      />
    </HoverCardProvider>,
  )
  await screen.findByRole('heading', { name: capturedTwoSetItem.name })
  expect(itemShownRef.current).toBe(true)
  await userEvent.hover(await screen.findByRole('row', { name: /Captain's Set/ }))
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(nextItem.name) }))
  await screen.findByText('Loading…')
  expect(screen.getByRole('navigation', { name: 'Detail breadcrumb' })).toHaveTextContent(
    capturedTwoSetItem.name,
  )
  expect(itemShownRef.current).toBe(true)
  unmount()
  expect(itemShownRef.current).toBe(false)
})

describe('ResourceDetailPane errors from the API path', () => {
  it('shows a report link for a 200 response the item mapper cannot read', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () => new Response(JSON.stringify({ ...capturedItem, augment_sockets: null })),
    )
    renderItemDetail()
    expect(await screen.findByText('Something went wrong on our side.')).toBeInTheDocument()
    const report = screen.getByRole('link', { name: 'Report a bug' })
    const issueUrl = new URL(report.getAttribute('href') ?? '')
    expect(report).toHaveAttribute('target', '_blank')
    expect(issueUrl.searchParams.get('labels')).toBe('bug')
    expect(issueUrl.searchParams.get('title')).toContain('/v1/items/test-7716')
    expect(issueUrl.searchParams.get('body')).toContain('/v1/items/test-7716: augment_sockets')
    expect(issueUrl.searchParams.get('body')).toContain('**Site version:**')
    expect(issueUrl.searchParams.get('body')).toContain('**API base URL:**')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('shows connection guidance and recovers when Retry succeeds', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue(new Response(JSON.stringify(capturedItem)))
    renderItemDetail()
    expect(await screen.findByText('Could not reach the game-data service.')).toBeInTheDocument()
    expect(screen.getByText('Check your connection, then retry.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: capturedItem.name })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Report a bug' })).toBeNull()
  })
})

const twoSetCards = [
  {
    name: 'pane',
    card: (
      <ResourceDetailPane
        resourceInUrl={{ category: 'items', slug: capturedTwoSetItem.slug }}
        pickerCategory="items"
      />
    ),
  },
  { name: 'hover', card: <ItemHoverContent itemSlug={capturedTwoSetItem.slug} /> },
]

it.each(twoSetCards)(
  'keeps successful set content and reports the failed set path in the $name',
  async ({ card }) => {
    let hasSetFailure = true
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const path = new URL(String(request)).pathname
      if (path === `/v1/sets/${capturedCaptainSet.slug}` && hasSetFailure) {
        return Promise.resolve(new Response('Unavailable', { status: 500 }))
      }
      const responses: Record<string, unknown> = {
        [`/v1/items/${capturedTwoSetItem.slug}`]: capturedTwoSetItem,
        [`/v1/sets/${capturedCaptainSet.slug}`]: capturedCaptainSet,
        [`/v1/sets/${capturedDevilSet.slug}`]: capturedDevilSet,
      }
      return Promise.resolve(new Response(JSON.stringify(responses[path])))
    })
    const { container } = render(card)
    expect(await screen.findByText('The game-data service had a problem.')).toBeInTheDocument()
    expect(await screen.findByRole('row', { name: /The Devil's Handiwork/ })).toBeInTheDocument()
    const report = screen.getByRole('link', { name: 'Report a bug' })
    expect(new URL(report.getAttribute('href')!).searchParams.get('title')).toContain(
      `/v1/sets/${capturedCaptainSet.slug}`,
    )
    expect(screen.queryByRole('row', { name: /Captain's Set/ })).toBeNull()
    hasSetFailure = false
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('row', { name: /Captain's Set/ })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Report a bug' })).toBeNull())
    expect(
      Array.from(container.querySelectorAll('.resources-set-name'), (name) => name.textContent),
    ).toEqual(capturedTwoSetItem.sets.map((set) => set.name))
    expect(fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
      `/v1/items/${capturedTwoSetItem.slug}`,
      `/v1/sets/${capturedCaptainSet.slug}`,
      `/v1/sets/${capturedDevilSet.slug}`,
      `/v1/sets/${capturedCaptainSet.slug}`,
    ])
  },
)

it('reports the first failed set in item order when both set requests fail', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation((request) =>
    Promise.resolve(
      new URL(String(request)).pathname === `/v1/items/${capturedTwoSetItem.slug}`
        ? new Response(JSON.stringify(capturedTwoSetItem))
        : new Response('Unavailable', { status: 500 }),
    ),
  )
  render(twoSetCards[0].card)
  const report = await screen.findByRole('link', { name: 'Report a bug' })
  expect(new URL(report.getAttribute('href')!).searchParams.get('title')).toContain(
    `/v1/sets/${capturedTwoSetItem.sets[0].slug}`,
  )
  expect(screen.getAllByText('The game-data service had a problem.')).toHaveLength(1)
})
