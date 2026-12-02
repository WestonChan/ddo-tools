import { describe, it, expect, vi, afterEach } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  slugFromPathSegment,
  type Slug,
  ApiError,
  API_HTTP_ERROR,
  API_NETWORK_ERROR,
} from '../../../lib/api'
import { render } from '../../../test/renderWithQueryClient'
import { ResourceDetailPane } from './ResourceDetailPane'
import type { Item } from '../queries/items'

const navigateMock = vi.fn()
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigateMock,
}))

const MELANCHOLIC_SLOT = {
  sortOrder: 0,
  slotTypeSlug: slugFromPathSegment('lamordia-melancholic-accessory')!,
  optionSetSlug: null,
  label: 'lamordia: melancholic (accessory)',
  family: 'lamordia',
  qualifier: 'accessory',
  options: [],
}
const AUGMENTS_BY_SLOT_LABEL = {
  [MELANCHOLIC_SLOT.label]: [
    {
      slug: slugFromPathSegment('test-1')!,
      name: 'Melancholic Charisma',
      minimumLevel: 8,
      slots: ['lamordia: melancholic (accessory)'],
      recipes: [],
    },
  ],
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
    augmentSlots: [MELANCHOLIC_SLOT],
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
    return { data: itemDetailFor(slug), isPending: false, error: null }
  },
  useFittingAugmentsBySlotLabel: (label: string | null) => ({
    data: label === null ? undefined : (AUGMENTS_BY_SLOT_LABEL[label] ?? []),
    isPending: false,
    error: null,
  }),
  useSets: () => [],
  useSet: () => ({ data: undefined, isPending: false, error: null }),
}))

afterEach(() => {
  cleanup()
})

describe('ResourceDetailPane', () => {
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

  it('does not carry an expanded augment slot over to the next item', async () => {
    const user = userEvent.setup()
    const { rerender } = render(
      <ResourceDetailPane
        resourceInUrl={{
          category: 'items',
          slug: slugFromPathSegment('test-42')!,
          name: 'Test Item',
        }}
        pickerCategory="items"
      />,
    )
    await user.click(screen.getByRole('button', { name: /Lamordia: Melancholic/ }))
    expect(screen.getByText('Melancholic Charisma')).toBeInTheDocument()

    rerender(
      <ResourceDetailPane
        resourceInUrl={{
          category: 'items',
          slug: slugFromPathSegment('test-43')!,
          name: 'Other Item',
        }}
        pickerCategory="items"
      />,
    )

    expect(screen.getByRole('heading', { level: 2, name: 'Other Item' })).toBeInTheDocument()
    expect(screen.queryByText('Melancholic Charisma')).toBeNull()
    expect(screen.getByRole('button', { name: /Lamordia: Melancholic/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })
})
