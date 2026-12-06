import { itemSlots, itemSlotCollections, type Item, toItem } from '../queries/items'

import { describe, it, expect, vi, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  slugFromPathSegment,
  type Slug,
  type ApiItemDetail,
  ApiError,
  API_HTTP_ERROR,
  API_NETWORK_ERROR,
} from '../../../lib/api'
import { render } from '../../../test/renderWithQueryClient'
import { ResourceDetailPane } from './ResourceDetailPane'

import type { ItemDetailCardProps } from './detail/ItemDetailCard'
import { apiFixture } from '../../../test/apiFixture'

import collectiveResponse from '../queries/fixtures/item-legendary-collective-sight.json'
const cardProps = vi.fn<(props: ItemDetailCardProps) => void>()
vi.mock('./detail/ItemDetailCard', async (original) => {
  const cards = await original<typeof import('./detail/ItemDetailCard')>()
  return {
    ...cards,
    ItemDetailCard: (props: ItemDetailCardProps) => {
      cardProps(props)
      return <cards.ItemDetailCard {...props} />
    },
  }
})
const navigateMock = vi.fn()
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigateMock,
}))
const MELANCHOLIC_SLOT = {
  sortOrder: 0,
  slotTypeSlug: slugFromPathSegment('lamordia-melancholic-accessory')!,
  optionSetSlug: null,
  label: 'lamordia: melancholic (accessory)',
  kind: 'crafting_slot' as const,
  name: null,
  notCraftingReason: null,
  craftingSystem: { slug: slugFromPathSegment('lamordia')!, name: 'Lamordia' },
  options: [],
}
function itemDetailFor(slug: Slug): Item {
  return {
    notes: [],
    slug,
    name: slug === 'test-42' ? 'Test Item' : 'Other Item',
    equipmentSlot: 'Trinket',
    category: 'Trinket',
    type: null,
    minimumLevel: 12,
    enhancementBonus: null,
    material: null,
    requiredRace: null,
    description: 'A test item.',
    dropLocation: null,
    sets: [],
    canAcceptSentience: false,
    isMinorArtifact: false,
    wikiUrl: 'https://ddowiki.com/page/Item:Test_Item',
    isLegacy: false,
    weaponStats: null,
    armorStats: null,
    ...itemSlotCollections([MELANCHOLIC_SLOT]),
    modifiers: [],
    effects: [],
    clickies: [],
    quests: [],
    questChains: [],
    sagas: [],
    adventurePackDrops: [],
    sourcesBeyondQuests: [],
  }
}
vi.mock('../queries/useItems', () => ({
  useItemMatch: () => ({ data: null }),
  useItem: (slug: Slug | null) => {
    if (slug === null) return { data: undefined, isPending: false, error: null }
    if (slug === 'test-404') {
      return {
        data: undefined,
        isPending: false,
        error: new ApiError(API_HTTP_ERROR, 404, 'no'),
        refetch: vi.fn(),
      }
    }
    if (slug === 'test-500') {
      return {
        data: undefined,
        isPending: false,
        error: new ApiError(API_NETWORK_ERROR, 0, 'Failed to fetch'),
        refetch: vi.fn(),
      }
    }
    if (slug === 'test-405') return { data: undefined, isPending: false, error: null }
    if (slug === 'test-406') return { data: undefined, isPending: true, error: null }
    if (slug === collectiveResponse.slug)
      return {
        data: toItem(apiFixture(collectiveResponse) as ApiItemDetail),
        isPending: false,
        error: null,
      }
    return { data: itemDetailFor(slug), isPending: false, error: null }
  },
  useSets: () => [],
  useSet: () => ({ data: undefined, isPending: false, error: null }),
}))
afterEach(() => {
  cleanup()
  cardProps.mockClear()
})
describe('ResourceDetailPane', () => {
  it('owns the preview outside the card, resets it, and drops it when the item changes', async () => {
    const item = toItem(apiFixture(collectiveResponse) as ApiItemDetail)
    const socket = itemSlots(item).find((socket) => socket.options.length > 0)!
    const key = `socket-${socket.sortOrder}`
    const { rerender, container } = render(
      <ResourceDetailPane
        resourceInUrl={{ category: 'items', slug: item.slug }}
        pickerCategory="items"
      />,
    )
    const input = (): NonNullable<ItemDetailCardProps['socketPicks']> =>
      cardProps.mock.lastCall![0].socketPicks!
    expect(input().kind).toBe('preview')
    expect(
      screen.getByText('Preview only. Equip it on the Gear page to keep these picks.'),
    ).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
    function choose(): void {
      const preview = input()
      if (preview.kind !== 'preview') throw new Error('Expected a preview input')
      preview.choose(key, {
        kind: 'option',
        position: 0,
        option: socket.options[0],
        recipePosition: 0,
      })
    }
    act(choose)
    expect(container.querySelector(`[data-row-key="${key}"]`)).toHaveTextContent(
      socket.options[0].name,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(input().picks.size).toBe(0)
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
    act(choose)
    rerender(
      <ResourceDetailPane
        resourceInUrl={{ category: 'items', slug: slugFromPathSegment('test-42')! }}
        pickerCategory="items"
      />,
    )
    expect(input().picks.size).toBe(0)
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
  })
  it('renders the parsed item body when the URL points at an item', () => {
    render(
      <ResourceDetailPane
        resourceInUrl={{
          category: 'items',
          slug: slugFromPathSegment('test-42')!,
          name: 'Test Item',
        }}
        pickerCategory="items"
      />,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Test Item' })).toBeInTheDocument()
    expect(screen.getByText('A test item.')).toBeInTheDocument()
  })
  it('focuses the heading when a hover card opens the item', () => {
    const onFocusItem = vi.fn()
    render(
      <ResourceDetailPane
        resourceInUrl={{ category: 'items', slug: slugFromPathSegment('test-42')! }}
        pickerCategory="items"
        focusItemSlug={slugFromPathSegment('test-42')!}
        onFocusItem={onFocusItem}
      />,
    )
    expect(screen.getByRole('heading', { name: 'Test Item' })).toHaveFocus()
    expect(onFocusItem).toHaveBeenCalledOnce()
  })
  it('resolves a nameless URL entry from its item detail', () => {
    render(
      <ResourceDetailPane
        resourceInUrl={{ category: 'items', slug: slugFromPathSegment('test-42')! }}
        pickerCategory="items"
      />,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Test Item' })).toBeInTheDocument()
    expect(screen.getAllByText('Test Item').length).toBeGreaterThan(1)
  })
  it('renders the no-selection empty state when resourceInUrl is null', () => {
    render(<ResourceDetailPane resourceInUrl={null} pickerCategory="items" />)
    expect(screen.getByRole('status')).toHaveTextContent(/select an item/i)
  })
  it('renders not-found for a slug the API does not know', () => {
    render(
      <ResourceDetailPane
        resourceInUrl={{ category: 'items', slug: slugFromPathSegment('test-404')! }}
        pickerCategory="items"
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Item link "test-404" was not found.')
  })
  it('keeps the pane loading placeholder and status role until the item exists', () => {
    render(
      <ResourceDetailPane
        resourceInUrl={{ category: 'items', slug: slugFromPathSegment('test-406')! }}
        pickerCategory="items"
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(screen.queryByRole('heading', { name: 'Loading item…' })).toBeNull()
  })
  it('keeps the pane not-found placeholder and recovery hint', () => {
    render(
      <ResourceDetailPane
        resourceInUrl={{ category: 'items', slug: slugFromPathSegment('test-405')! }}
        pickerCategory="items"
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Item link "test-405" was not found.')
    expect(screen.getByRole('status')).toHaveTextContent('Pick another row from the list.')
  })
  it('renders an error state for a transport failure', () => {
    render(
      <ResourceDetailPane
        resourceInUrl={{ category: 'items', slug: slugFromPathSegment('test-500')! }}
        pickerCategory="items"
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Could not reach the game-data service.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Report a bug' })).toBeNull()
  })
  it('renders the DetailBreadcrumbBar with breadcrumb at depth 1 (no back arrow)', () => {
    render(
      <ResourceDetailPane
        resourceInUrl={{
          category: 'items',
          slug: slugFromPathSegment('test-42')!,
          name: 'Test Item',
        }}
        pickerCategory="items"
      />,
    )
    expect(screen.getByRole('button', { name: /back to items/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /back one level/i })).toBeNull()
  })
})
