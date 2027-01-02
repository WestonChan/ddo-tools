import { SourceDetailCard, SetDetailCard, AugmentDetailCard, ItemDetailCard } from './ResourceCard'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { HoverCardProvider } from '../../../../components'
import type {
  ApiItemDetail,
  ApiVendorDetail,
  ApiSetDetail,
  ApiAugmentDetail,
} from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import sword from '../../queries/fixtures/item-shining-reliquary-longsword.json'
import verge from '../../queries/fixtures/item-cacophonic-verge.json'
import dampened from '../../queries/fixtures/item-dampened-cacophonic-verge.json'
import galrias from '../../queries/fixtures/vendor-galrias-the-smith.json'
import relic from '../../queries/fixtures/quest-a-relic-of-a-sovereign-past.json'
import vendor from '../../queries/fixtures/vendor-steps-obliss.json'
import chain from '../../queries/fixtures/quest-chain-the-lost-seekers.json'
import quest from '../../queries/fixtures/quest-death-house.json'
import set from '../../queries/fixtures/set-alluring-elocution.json'
import augment from '../../queries/fixtures/augment-alluring-elocution.json'
import rune from '../../queries/fixtures/augment-eldritch-rune-of-skill--charisma.json'
import group from '../../queries/fixtures/effect-charisma-skills.json'
import staff from '../../queries/fixtures/item-1-quarterstaff-of-lesser-halfling-bane.json'
import curse from '../../queries/fixtures/effect-curse-of-weakness.json'
import { toItem, toAugmentDetail } from '../../queries/items'
import { toQuestChain, toVendor } from '../../queries/sources'
import { toSetDetail } from '../../queries/sets'
import { setDetailQueryOptions, augmentDetailQueryOptions } from '../../queries/useItems'
import { GALLERY_FILLED_SOCKET_PICKS, galleryItemBySlug, gallerySlug } from '../../dev/galleryItems'
import { seedGalleryQueries } from '../../dev/gallerySeed'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function pane(content: ReactNode, response?: unknown): string[] {
  vi.useFakeTimers()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  seedGalleryQueries(client)
  client.setQueryData(
    setDetailQueryOptions(apiFixture(set).slug).queryKey,
    toSetDetail(apiFixture(set) as ApiSetDetail),
  )
  client.setQueryData(
    augmentDetailQueryOptions(apiFixture(rune).slug).queryKey,
    toAugmentDetail(apiFixture(rune) as ApiAugmentDetail),
  )
  const requests: string[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input))
    requests.push(url.pathname + url.search)
    return Response.json(response ?? {})
  })
  render(
    <QueryClientProvider client={client}>
      <HoverCardProvider>{content}</HoverCardProvider>
    </QueryClientProvider>,
  )
  return requests
}

async function openName(
  name: HTMLElement,
  kind: string,
  requests: string[],
  expected: string[],
  shouldFocus = false,
): Promise<HTMLElement> {
  expect(name).toBeVisible()
  if (shouldFocus) {
    fireEvent.keyDown(document, { key: 'Tab' })
    act(() => name.focus())
    expect(name).toHaveFocus()
  } else fireEvent.mouseOver(name)
  await act(() => vi.advanceTimersByTimeAsync(119))
  expect(screen.queryByRole('dialog')).toBeNull()
  await act(() => vi.advanceTimersByTimeAsync(1))
  expect(requests).toEqual(expected)
  const card = screen.getByRole('dialog')
  expect(card).toHaveAttribute('data-kind', kind)
  return card
}

const item = toItem(apiFixture(sword) as ApiItemDetail)
const source = toVendor(apiFixture(vendor) as ApiVendorDetail)
const questChain = toQuestChain(apiFixture(chain))
const [list] = source.itemLists
const [drop] = sword.quests
const [firstQuest] = chain.quests

it.each([
  {
    place: 'Obtained from',
    content: <ItemDetailCard item={item} />,
    target: drop,
    kind: 'quest',
    address: '/v1/quests/' + drop.slug,
    response: { ...quest, ...drop, items: [] },
    hasInlineText: false,
  },
  {
    place: 'Galrias the Smith',
    content: <SourceDetailCard source={toVendor(apiFixture(galrias) as ApiVendorDetail)} />,
    target: galrias.quest,
    kind: 'quest',
    address: '/v1/quests/' + relic.slug,
    response: relic,
    hasInlineText: true,
  },
  {
    place: 'a quest chain',
    content: <SourceDetailCard source={questChain} />,
    target: firstQuest,
    kind: 'quest',
    address: '/v1/quests/' + firstQuest.slug,
    response: { ...quest, ...firstQuest, items: [] },
    hasInlineText: true,
  },
  {
    place: 'the vendor',
    content: <ItemDetailCard item={item} />,
    target: vendor,
    kind: 'vendor',
    address: '/v1/vendors/' + vendor.slug,
    response: vendor,
    hasInlineText: false,
  },
  {
    place: 'Accepted items',
    content: <SourceDetailCard source={source} />,
    target: list,
    kind: 'itemList',
    address: '/v1/vendors/' + vendor.slug,
    response: vendor,
    hasInlineText: true,
  },
  {
    place: 'the price',
    content: <ItemDetailCard item={item} />,
    target: sword.vendors[0].price[0],
    kind: 'itemList',
    address: '/v1/vendors/' + vendor.slug,
    response: vendor,
    hasInlineText: true,
  },
  {
    place: 'an item cost',
    content: <ItemDetailCard item={toItem(apiFixture(verge) as ApiItemDetail)} />,
    target: dampened,
    kind: 'item',
    address: '/v1/items?slug=' + dampened.slug + '&view=full&limit=50',
    response: { items: [dampened], total: 1, limit: 50, offset: 0 },
    hasInlineText: true,
  },
  {
    place: 'set augments',
    content: <SetDetailCard setSlug={apiFixture(set).slug} />,
    target: augment,
    kind: 'augment',
    address: '/v1/augments/' + augment.slug,
    response: augment,
    hasInlineText: true,
  },
])(
  'toggles the $kind card in $place',
  async ({ place, content, target, kind, address, response, hasInlineText }) => {
    const requests = pane(content, response)
    const scope =
      place === 'Accepted items'
        ? within(screen.getByText(place).closest<HTMLElement>('section')!)
        : screen
    const name = scope.getByRole('button', { name: target.name })
    expect(name.tagName).toBe('SPAN')
    expect(name.className).toBe(
      'resources-hover-anchor' +
        (hasInlineText ? ' resources-hover-anchor--inline focus-ring-proxy' : ''),
    )
    expect(name).toHaveAttribute('tabindex', '0')
    const card = await openName(name, kind, requests, [address])
    expect(card).toHaveTextContent(target.name)
    fireEvent.click(name)
    expect(screen.queryByRole('dialog')).toBeNull()
  },
)

it('opens the linked item on click after fetching its card', async () => {
  const open = vi.fn()
  const requests = pane(<SourceDetailCard source={source} onOpenItem={open} />, {
    items: [sword],
    total: 1,
    limit: 50,
    offset: 0,
  })
  const name = screen.getByRole('button', { name: sword.name })
  expect(name.tagName).toBe('BUTTON')
  expect(name).toHaveClass('resources-hover-anchor--inline', 'focus-ring-proxy')
  expect(
    await openName(name, 'item', requests, [
      '/v1/items?slug=' + sword.slug + '&view=full&limit=50',
    ]),
  ).toHaveTextContent(sword.name)
  fireEvent.click(name)
  expect(open).toHaveBeenCalledWith(item.slug, item.name)
})

it.each([
  {
    place: 'the ledger',
    content: <ItemDetailCard item={toItem(apiFixture(staff) as ApiItemDetail)} />,
    effect: curse,
    selector: '.ledger-row[data-hover-card-kind="enchantment"]',
  },
  {
    place: 'an augment',
    content: <AugmentDetailCard augmentSlug={apiFixture(rune).slug} />,
    effect: group,
    selector: '.resources-hover-effect-row',
  },
])('opens an enchantment on row focus in $place', async ({ content, effect, selector }) => {
  const requests = pane(content, { effects: [effect], total: 1, limit: 50, offset: 0 })
  const row = [...document.querySelectorAll<HTMLElement>(selector)].find((row) =>
    row.textContent?.includes(effect.name),
  )!
  expect(row.querySelector('[data-toggles-card]')).toHaveClass('resources-hover-anchor')
  expect(
    await openName(
      row,
      'enchantment',
      requests,
      [
        '/v1/effects?items_limit=0&augments_limit=0&set_tiers_limit=0&slug=' +
          effect.slug +
          '&view=full&limit=50',
      ],
      true,
    ),
  ).toHaveTextContent(effect.name)
})

it('opens the enchantment, group and stat in the same stack without fetching', async () => {
  const ring = galleryItemBySlug(gallerySlug('enchanted-ring'))
  const requests = pane(<ItemDetailCard item={ring} />)
  const name = screen.getByText('Spell Power')
  const enchantment = await openName(name, 'enchantment', requests, [])
  const groupName = enchantment.querySelector<HTMLElement>(
    '.resources-effect-bonus-group [data-toggles-card]',
  )!
  expect(groupName).toHaveTextContent('Spell Power')
  fireEvent.mouseOver(groupName)
  await act(() => vi.advanceTimersByTimeAsync(120))
  const cards = screen.getAllByRole('dialog')
  expect(cards).toHaveLength(2)
  const member = within(cards[1]).getByText('Fire Spell Power')
  fireEvent.mouseOver(member)
  await act(() => vi.advanceTimersByTimeAsync(120))
  const stack = screen.getAllByRole('dialog')
  expect(stack).toHaveLength(3)
  expect(stack[2].querySelector('.detail-card__name')).toHaveTextContent('Fire Spell Power')
  expect(stack[2].querySelector('.detail-card__facts')).toBeNull()
  expect(stack[2].querySelector('[data-section-key="origin"]')).toBeNull()
  expect(requests).toEqual([])
})

it('opens the enhancement with no detail request', async () => {
  const requests = pane(<ItemDetailCard item={item} />)
  const row = document.querySelector<HTMLElement>(
    '.ledger-row[data-row-key^="item-enhancement-"] [data-toggles-card]',
  )!
  expect(await openName(row, 'enchantment', requests, [])).toHaveTextContent('Enhancement')
})

it.each(['.resources-craft-pick-title', '.ledger-row[data-row-key^="socket-"]'])(
  'opens the picked augment from %s',
  async (selector) => {
    const requests = pane(
      <ItemDetailCard
        item={galleryItemBySlug(gallerySlug('filled-sockets'))}
        socketPicks={{ kind: 'readonly', picks: GALLERY_FILLED_SOCKET_PICKS }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /more ingredient|Show recipes/ }))
    const name = document.querySelector<HTMLElement>(selector + ' [data-toggles-card]')!
    expect(await openName(name, 'augment', requests, [])).toHaveTextContent(name.textContent!)
  },
)
