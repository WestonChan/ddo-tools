import {
  AugmentDetailCard,
  AugmentHoverCard,
  ItemHoverContent,
  SetDetailCard,
  SetHoverCard,
  QuestDetailCard,
  QuestHoverCard,
  SourceDetailCard,
  SourceHoverCard,
  ItemDetailCard,
  ItemHoverCard,
  BonusDetailCard,
  BonusHoverCard,
  ItemListDetailCard,
  ItemListHoverCard,
} from './ResourceCard'
import { sourceNameCard } from './referenceCards'
import { ReferenceName } from './ReferenceName'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { JSX } from 'react'
import { readFileSync } from 'node:fs'
import {
  slugFromPathSegment,
  type Slug,
  ApiError,
  API_RESPONSE_ERROR,
  type ApiAugment,
  type ApiAugmentDetail,
  type ServedEffect,
  type ApiCraftingSystemDetail,
  type ApiVendorDetail,
  type ApiItemDetail,
  type ApiEventDetail,
  type ApiQuestDetail,
  type ApiSetDetail,
} from '../../../../lib/api'
import { apiFixture, effectDetailFixture } from '../../../../test/apiFixture'
import { cardNameIn } from '../../../../test/cardNameIn'
import capturedNullIconSetResponse from '../../queries/fixtures/set-conduit-of-the-titans.json'
import { render } from '../../../../test/renderWithQueryClient'
import { searchText } from '../../../../lib/searchWords'
import { CardSearch, HoverCardProvider } from '../../../../components'

import type { OpenItem } from './useOpenItemFromCard'
import { EffectListFullView } from './EffectList'
import { setEffectRows } from './effectRows'
import capturedItemResponse from '../../queries/fixtures/item-stolen-necklace-level-25.json'
import capturedRingResponse from '../../queries/fixtures/item-adversion.json'
import adventurePackResponse from '../../queries/fixtures/adventure-pack-magic-of-myth-drannor.json'
import questChainResponse from '../../queries/fixtures/quest-chain-the-lost-seekers.json'
import sagaResponse from '../../queries/fixtures/saga-the-haunting-of-saltmarsh.json'
import craftingSystemResponse from '../../queries/fixtures/crafting-system-slave-lords-crafting.json'
import vendorResponse from '../../../../test/fixtures/vendor-morten-edgewright.json'
import stepsVendorResponse from '../../queries/fixtures/vendor-steps-obliss.json'
import { toQuestDetail } from '../../queries/quests'
import relicResponse from '../../queries/fixtures/quest-a-relic-of-a-sovereign-past.json'
import anniversaryResponse from '../../queries/fixtures/event-anniversary-party.json'
import galriasResponse from '../../queries/fixtures/vendor-galrias-the-smith.json'
import ruinsResponse from '../../queries/fixtures/quest-ruins-of-myth-drannor.json'
import vecnaResponse from '../../queries/fixtures/adventure-pack-vecna-unleashed.json'
import snowpeaksResponse from '../../queries/fixtures/event-snowpeaks-festival.json'
import eventResponse from '../../queries/fixtures/event-treasure-of-crystal-cove.json'
import blueChoices from '../../queries/fixtures/augments-picker-blue.json'
import augmentResponse from '../../queries/fixtures/augment-martial--shocking-burst-stunning-10-heightened-awareness-4.json'
import capturedAugmentResponse from '../../queries/fixtures/augment-solar-gem-of-physical-resistance-rating-heroic.json'
import groupedAugmentResponse from '../../queries/fixtures/augment-eldritch-rune-of-skill--charisma.json'
import dreadStalkerResponse from '../../queries/fixtures/set-dread-stalker.json'
import dreadIslesCurseResponse from '../../queries/fixtures/set-the-legendary-dread-isles-curse.json'
import etherealResponse from '../../queries/fixtures/set-ethereal.json'
import emptySetResponse from '../../queries/fixtures/set-epic-elemental-evil-set.json'
import { GALLERY_AUGMENT_DETAILS, galleryItemBySlug, gallerySlug } from '../../dev/galleryItems'
import capturedSetResponse from '../../queries/fixtures/set-devoted-heart.json'
import riposteDetailResponse from '../../queries/fixtures/effect-riposte.json'
import groupDetailResponse from '../../queries/fixtures/effect-charisma-skills.json'
import charismaDetailResponse from '../../queries/fixtures/effect-charisma.json'
import { toAugmentDetail, toAugmentSummary, toItem } from '../../queries/items'

import { toSetDetail } from '../../queries/sets'
import {
  toAdventurePack,
  toQuestChain,
  toSaga,
  toCraftingSystem,
  toVendor,
  toEvent,
} from '../../queries/sources'

const capturedNullIconSet = apiFixture(capturedNullIconSetResponse)
const capturedItem = apiFixture(capturedItemResponse)
const capturedRing = apiFixture(capturedRingResponse)
const adventurePack = apiFixture(adventurePackResponse)
const questChain = apiFixture(questChainResponse)
const saga = apiFixture(sagaResponse)
const craftingSystem = apiFixture(craftingSystemResponse)
const vendor = apiFixture(vendorResponse)
const stepsVendor = apiFixture(stepsVendorResponse)
const ruins = apiFixture(ruinsResponse)
const snowpeaks = apiFixture(snowpeaksResponse)
const vecna = apiFixture(vecnaResponse)
const relic = apiFixture(relicResponse) as ApiQuestDetail
const anniversary = apiFixture(anniversaryResponse) as ApiEventDetail
const galrias = apiFixture(galriasResponse) as ApiVendorDetail
const exchange = anniversary.items.find((row) => row.vendor)!
const listOffer = stepsVendor.items[0]
const stepsQuest: ApiQuestDetail = {
  ...ruins,
  slug: gallerySlug('list-prices'),
  items: [
    {
      ...listOffer,
      loot_type: null,
      chest: null,
      vendor: { slug: stepsVendor.slug, name: stepsVendor.name },
    } as ApiQuestDetail['items'][number],
  ],
  augments: [
    {
      ...ruins.augments[0],
      loot_type: null,
      vendor: { slug: stepsVendor.slug, name: stepsVendor.name },
      price: (stepsVendor as ApiVendorDetail).items[0].price,
    },
  ],
}
const twoVendorQuest: ApiQuestDetail = {
  ...relic,
  slug: gallerySlug('two-vendors'),
  items: [
    ...relic.items,
    ...relic.items
      .filter((item) => item.vendor)
      .map((item) => ({ ...item, vendor: exchange.vendor!, price: exchange.price })),
  ],
}
const event = apiFixture(eventResponse)
const augment = apiFixture(augmentResponse)
const capturedAugment = apiFixture(capturedAugmentResponse)
const groupedAugment = apiFixture(groupedAugmentResponse)
const capturedSet = apiFixture(capturedSetResponse)
const dreadStalker = apiFixture(dreadStalkerResponse)
const dreadIslesCurse = apiFixture(dreadIslesCurseResponse)
const ethereal = apiFixture(etherealResponse)
const emptySet = apiFixture(emptySetResponse)
const setsBySlug = new Map(
  [capturedSet, capturedNullIconSet, dreadStalker, dreadIslesCurse, ethereal, emptySet].map(
    (set) => [set.slug, set as ApiSetDetail],
  ),
)
const riposteDetail = apiFixture(riposteDetailResponse)
const riposteGem = apiFixture(blueChoices).augments.find((gem) =>
  gem.effects.some((effect) => effect.effect.slug === riposteDetail.slug),
)!
const riposteAugment = {
  ...toAugmentSummary(riposteGem as ApiAugment),
  notes: [],
  modifiers: [],
  effectDescription: riposteGem.effect_description,
}
const augmentDetails = [...GALLERY_AUGMENT_DETAILS, riposteAugment]
const groupDetail = apiFixture(groupDetailResponse)
const charismaDetail = apiFixture(charismaDetailResponse)

function cardForVariant(
  variant: 'pane' | 'hover',
  pane: JSX.Element,
  hover: JSX.Element,
): JSX.Element {
  return new Map([
    ['pane', pane],
    ['hover', hover],
  ]).get(variant)!
}

function questForSlug(slug: Slug): ReturnType<typeof toQuestDetail> {
  const captured = [ruins, relic, stepsQuest, twoVendorQuest].find((quest) => quest.slug === slug)
  if (captured) return toQuestDetail(captured)
  const item = {
    slug: slugFromPathSegment('test-11')!,
    name: 'Storm Blade',
    slot: 'Main Hand',
    minimum_level: 20,
    price: [],
    vendor: null,
    is_rare: false,
    loot_type: 'chest',
    chest: 'end chest',
  }
  return toQuestDetail({
    slug,
    name: 'The Storm',
    pack: 'Storm Pack',
    patron: 'House Storm',
    level: slug === slugFromPathSegment('epic-only') ? null : 10,
    epic_level: 30,
    is_raid: true,
    items: [item, { ...item, chest: 'other chest' }],
    augments: [],
  })
}

const navigateMock = vi.fn()
let hasItemDamage = false
let hasItemEffectInAugment = false
let failedHoverKind: 'item' | 'augment' | 'set' | 'quest' | 'source' | 'effect' | null = null
let pendingHoverKind: 'item' | 'augment' | 'set' | 'quest' | 'source' | 'effect' | null = null
let effectVocabularyDetail: typeof riposteDetail | typeof groupDetail | typeof charismaDetail =
  riposteDetail
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigateMock }))
vi.mock('../../queries/useItems', () => ({
  isItemCardReady: () => pendingHoverKind !== 'item',
  isEffectReady: () => pendingHoverKind !== 'effect',
  isDetailQueryReady: (_queryClient: unknown, detailQuery: { queryKey: string[] }) => {
    const kind = detailQuery.queryKey[0]
    return (
      (kind !== 'sets' || pendingHoverKind !== 'set') &&
      (kind !== 'quests' || pendingHoverKind !== 'quest') &&
      (kind !== 'sources' || pendingHoverKind !== 'source')
    )
  },
  augmentDetailQueryOptions: (slug: Slug) => ({
    queryKey: ['augments', 'detail', slug],
    queryFn: () => new Promise(() => {}),
  }),
  setDetailQueryOptions: (slug: Slug) => ({
    queryKey: ['sets', 'detail', slug],
    queryFn: () => new Promise(() => {}),
  }),
  questDetailQueryOptions: (slug: Slug) => ({
    queryKey: ['quests', 'detail', slug],
    queryFn: () => new Promise(() => {}),
  }),
  sourceDetailQueryOptions: (kind: string, slug: Slug) => ({
    queryKey: ['sources', kind, slug],
    queryFn: () => new Promise(() => {}),
  }),
  useItem: () => ({
    isPending: pendingHoverKind === 'item',
    error:
      failedHoverKind === 'item'
        ? new ApiError(API_RESPONSE_ERROR, 0, 'Invalid /v1/items/test-7716: body')
        : null,
    refetch: vi.fn(),
    data:
      pendingHoverKind === 'item' || failedHoverKind === 'item'
        ? undefined
        : toItem({
            ...((failedHoverKind === 'set' ? capturedRing : capturedItem) as ApiItemDetail),
            modifiers: hasItemDamage ? [augment.modifiers[0]] : [],
          }),
  }),
  useAugment: (slug: Slug) => ({
    isPending: pendingHoverKind === 'augment',
    error:
      failedHoverKind === 'augment'
        ? new ApiError(API_RESPONSE_ERROR, 0, 'Invalid /v1/augments/test-77: body')
        : null,
    refetch: vi.fn(),
    data:
      pendingHoverKind === 'augment' || failedHoverKind === 'augment'
        ? undefined
        : (augmentDetails.find((piece) => piece.slug === slug) ??
          toAugmentDetail({
            ...(capturedAugment as ApiAugmentDetail),
            effects: (hasItemEffectInAugment
              ? [capturedItem.effects[0]]
              : capturedAugment.effects) as ServedEffect[],
            modifiers: augment.modifiers,
          })),
  }),
  useSourceDetail: (kind: import('../../queries/sources').SourceDetailKind, slug: Slug) =>
    ({
      adventurePack: () => ({
        isPending: pendingHoverKind === 'source',
        data:
          failedHoverKind === 'source' || pendingHoverKind === 'source'
            ? undefined
            : toAdventurePack(adventurePack),
        error:
          failedHoverKind === 'source'
            ? new ApiError(API_RESPONSE_ERROR, 0, 'Invalid /v1/adventure-packs/test-3: items')
            : null,
        refetch: vi.fn(),
      }),
      questChain: () => ({
        isPending: pendingHoverKind === 'source',
        data: pendingHoverKind === 'source' ? undefined : toQuestChain(questChain),
      }),
      saga: () => ({
        isPending: pendingHoverKind === 'source',
        data: pendingHoverKind === 'source' ? undefined : toSaga(saga),
      }),
      craftingSystem: () => ({
        isPending: pendingHoverKind === 'source',
        data:
          pendingHoverKind === 'source'
            ? undefined
            : toCraftingSystem(craftingSystem as ApiCraftingSystemDetail),
      }),
      vendor: () => ({
        isPending: pendingHoverKind === 'source',
        data:
          pendingHoverKind === 'source'
            ? undefined
            : toVendor(slug === galrias.slug ? galrias : (vendor as ApiVendorDetail)),
      }),
      event: () => ({
        isPending: pendingHoverKind === 'source',
        data:
          pendingHoverKind === 'source'
            ? undefined
            : toEvent(slug === anniversary.slug ? anniversary : event),
      }),
    })[kind](),
  useQuest: (slug: Slug) => ({
    isPending: pendingHoverKind === 'quest',
    error:
      failedHoverKind === 'quest'
        ? new ApiError(API_RESPONSE_ERROR, 0, 'Invalid /v1/quests/test-7: items')
        : null,
    refetch: vi.fn(),
    data:
      failedHoverKind === 'quest' || pendingHoverKind === 'quest' ? undefined : questForSlug(slug),
  }),
  useEffectDetail: () => ({
    isPending: pendingHoverKind === 'effect',
    error:
      failedHoverKind === 'effect'
        ? new ApiError(API_RESPONSE_ERROR, 0, 'Invalid response for /v1/effects/test-386: body')
        : null,
    refetch: vi.fn(),
    data:
      failedHoverKind === 'effect' || pendingHoverKind === 'effect'
        ? undefined
        : effectDetailFixture(effectVocabularyDetail),
  }),
  useSets: (ids: number[]) =>
    ids.map((slug) => ({
      data: undefined,
      isPending: false,
      error:
        failedHoverKind === 'set'
          ? new ApiError(API_RESPONSE_ERROR, 0, `Invalid response for /v1/sets/${slug}: tiers`)
          : null,
      refetch: vi.fn(),
    })),
  useSet: (setSlug: Slug | null) => ({
    isPending: pendingHoverKind === 'set',
    error:
      failedHoverKind === 'set'
        ? new ApiError(
            API_RESPONSE_ERROR,
            0,
            `Invalid response for /v1/sets/${setSlug}: tiers[0].effects`,
          )
        : null,
    refetch: vi.fn(),
    data:
      failedHoverKind === 'set' || pendingHoverKind === 'set'
        ? undefined
        : toSetDetail((setSlug && setsBySlug.get(setSlug)) ?? (capturedSet as ApiSetDetail)),
  }),
}))

it.each([undefined, { name: 'Enhancement', itemCount: 12345 }, { name: 'Artifact', itemCount: 0 }])(
  'shares optional bonus type counts in pane and hover: %j',
  (bonusType) => {
    const { container } = render(
      <>
        <BonusDetailCard detailSlug={riposteDetail.slug} bonusType={bonusType} />
        <BonusHoverCard detailSlug={riposteDetail.slug} bonusType={bonusType} />
      </>,
    )
    const counts = [...container.querySelectorAll('[data-section-key="found-on"]')]
    expect(counts).toHaveLength(2)
    for (const section of counts) {
      expect(
        [...section.querySelectorAll('.detail-value-row__label')].map((label) => label.textContent),
      ).toEqual([
        'Items',
        ...(bonusType ? ['Items with ' + bonusType.name] : []),
        'Augments',
        'Set tiers',
      ])
      if (bonusType)
        expect(
          within(section as HTMLElement)
            .getByText('Items with ' + bonusType.name)
            .closest('.detail-value-row'),
        ).toHaveTextContent(bonusType.itemCount.toLocaleString('en-US'))
    }
    expect(counts[0].textContent).toBe(counts[1].textContent)
  },
)

it.each(['pending', 'failed'])('keeps type counts absent when detail is %s', (state) => {
  pendingHoverKind = state === 'pending' ? 'effect' : null
  failedHoverKind = state === 'failed' ? 'effect' : null
  render(
    <BonusHoverCard
      detailSlug={riposteDetail.slug}
      bonusType={{ name: 'Artifact', itemCount: 0 }}
    />,
  )
  expect(screen.queryByText('Items with Artifact')).toBeNull()
  expect(screen.queryByText('Found on')).toBeNull()
})

it('renders each effect stat in its own hover row', () => {
  render(<BonusHoverCard detailSlug={riposteDetail.slug} />)
  const armorRow = screen.getByText('Armor Class').closest('.hover-card-row')
  const savesRow = screen.getByText('Saving Throws').closest('.hover-card-row')
  expect(armorRow).not.toBeNull()
  expect(savesRow).not.toBeNull()
  expect(armorRow).not.toBe(savesRow)
})

it('labels a group and lists its member stats in separate hover rows', () => {
  effectVocabularyDetail = groupDetail
  render(<BonusHoverCard detailSlug={groupDetail.slug} />)
  expect(screen.getByText('Enchantment')).toBeInTheDocument()
  const bluffRow = screen.getByText('Bluff').closest('.hover-card-row')
  const diplomacyRow = screen.getByText('Diplomacy').closest('.hover-card-row')
  expect(bluffRow).not.toBeNull()
  expect(diplomacyRow).not.toBeNull()
  expect(bluffRow).not.toBe(diplomacyRow)
})

it('does not repeat a grouped bonus value and type beneath its facts', () => {
  const effect = toAugmentDetail(groupedAugment as ApiAugmentDetail).effects[0]
  render(<BonusHoverCard effect={effect} />)
  const groupRow = screen
    .getAllByText('Charisma Skills')
    .map((label) => label.closest('.hover-card-row'))
    .find(Boolean)
  expect(groupRow).toHaveTextContent('Charisma Skills')
  expect(groupRow).not.toHaveTextContent('Exceptional')
  expect(groupRow).not.toHaveTextContent('+6')
  expect(screen.getByText('Bluff')).toBeInTheDocument()
})

it('keeps item facts and shows its captured effect name with a plain type', () => {
  render(<ItemHoverContent itemSlug={slugFromPathSegment('test-7716')!} />)
  expect(screen.getByText('Stolen Necklace (Level 25)')).toBeInTheDocument()
  expect(screen.getByText('Charisma')).toBeInTheDocument()
  expect(screen.getByText('+8')).toHaveClass('resources-effect-value')
  expect(screen.getByText('Enhancement')).toHaveClass('resources-effect-type')
})

it('does not add modifier-only damage rows that the pane does not show', () => {
  hasItemDamage = true
  render(<ItemHoverContent itemSlug={slugFromPathSegment('test-7716')!} />)
  expect(screen.queryByText('1d6 Electric')).toBeNull()
})

it('shows the captured augment effect and dice as separate rows', () => {
  render(<AugmentHoverCard augmentSlug={slugFromPathSegment('test-77')!} />)
  expect(screen.getByText(/Solar Gem of Physical Resistance Rating/)).toBeInTheDocument()
  expect(screen.getByText(capturedAugment.effects[0].bonus_type)).toHaveClass(
    'resources-effect-type',
  )
  expect(screen.getByText('1d6 Electric')).toHaveClass('resources-effect-damage')
  expect(screen.queryByText('1d10 Electric')).toBeNull()
  expect(screen.getByRole('img', { name: 'Sun Augment Slot' })).toHaveClass(
    'augment-slot-symbol--sun',
  )
})

it('announces a hidden description hit on all three hover cards', () => {
  const item = galleryItemBySlug(gallerySlug('legacy-craftable-ring'))
  const effect = toItem(capturedItem as ApiItemDetail).effects.find(
    (effect) => effect.description && effect.description !== effect.verboseName,
  )!
  const height = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(120)
  try {
    for (const card of [
      <ItemHoverCard item={item} />,
      <AugmentHoverCard augmentSlug={slugFromPathSegment('test-77')!} />,
      <BonusHoverCard effect={effect} />,
    ]) {
      const view = (words: string[]): JSX.Element => <CardSearch value={words}>{card}</CardSearch>
      const { container, rerender, unmount } = render(view([]))
      const description = container.querySelector('.resources-detail-description')!
      const last = searchText(description.textContent!).words.at(-1)!
      expect(container.querySelector('.resources-brief-description')).not.toHaveTextContent(
        'Matches your search',
      )
      rerender(view([last]))
      expect(container.querySelector('.resources-brief-description')).toHaveTextContent(
        'Matches your search',
      )
      expect(description.querySelector('mark')).not.toBeNull()
      unmount()
    }
  } finally {
    height.mockRestore()
  }
})

for (const [variant, AugmentCard, BonusCard] of [
  ['pane', AugmentDetailCard, BonusDetailCard],
  ['hover', AugmentHoverCard, BonusHoverCard],
] as const) {
  it(`leads with the same searchable description on the ${variant} augment and enchantment`, () => {
    const effect = toItem(capturedItem as ApiItemDetail).effects.find(
      (effect) => effect.description && effect.description !== effect.verboseName,
    )!
    const { container } = render(
      <>
        <AugmentCard augmentSlug={slugFromPathSegment('test-77')!} />
        <BonusCard effect={effect} />
      </>,
    )
    const descriptions = container.querySelectorAll(
      '.detail-card__body > :first-child[data-section-key="description"] .resources-detail-description',
    )
    expect(descriptions).toHaveLength(2)
    expect(descriptions[1]).toHaveTextContent(effect.description!)
    for (const description of descriptions)
      expect(description.classList.contains('resources-detail-description--brief')).toBe(
        variant === 'hover',
      )
  })
  it(`matches the plain bonus type on the ${variant} cards for an augment and its enchantment`, () => {
    const effect = riposteAugment.effects.find((effect) => effect.slug === riposteDetail.slug)!
    const { container } = render(
      <>
        <AugmentCard augmentSlug={riposteAugment.slug} />
        <BonusCard effect={effect} />
      </>,
    )
    const augmentRows = container.querySelectorAll<HTMLElement>(
      '[data-section-key="enchantment-lines"] .resources-enchantment-row',
    )
    const statRows = container.querySelectorAll<HTMLElement>(
      '[data-section-key="granted-stats"] .resources-enchantment-row',
    )
    expect(augmentRows).toHaveLength(1)
    expect(statRows.length).toBeGreaterThan(0)
    const [augmentType, ...statTypes] = [...augmentRows, ...statRows].map((row) => {
      const cell = within(row).getByText(effect.bonusType!)
      return {
        tag: cell.tagName,
        className: cell.className,
        index: [...row.children].indexOf(cell),
        isBeforeValue: cell.nextElementSibling?.classList.contains('resources-effect-value'),
      }
    })
    for (const statType of statTypes) expect(augmentType).toEqual(statType)
    expect(augmentType).toEqual({
      tag: 'SPAN',
      className: 'resources-effect-type',
      index: 1,
      isBeforeValue: true,
    })
  })
}

it('shows an augment effect verbose name before its stat rows on nested hover', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <AugmentHoverCard augmentSlug={slugFromPathSegment('test-77')!} />
    </HoverCardProvider>,
  )
  const row = screen.getByText('Physical Resistance Rating').closest('.resources-hover-effect-row')!
  fireEvent.mouseEnter(row)
  act(() => vi.runAllTimers())
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.mouseEnter(cardNameIn(row))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  const verboseName = within(card).getByText('Artifact Physical Resistance Rating +10')
  const statRow = card.querySelector('[data-section-key="granted-stats"] .resources-effect-name')!
  expect(card.querySelector('.detail-card__name')!.compareDocumentPosition(verboseName) & 4).toBe(4)
  expect(verboseName.compareDocumentPosition(statRow) & 4).toBe(4)
})

it('shows a captured set effect verbose name before its stat rows on nested hover', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <SetHoverCard setSlug={slugFromPathSegment('test-6')!} />
    </HoverCardProvider>,
  )
  const row = screen.getByText('Positive Spell Power').closest('.resources-hover-effect-row')!
  fireEvent.mouseEnter(row)
  act(() => vi.runAllTimers())
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.mouseEnter(cardNameIn(row))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  const verboseName = within(card).getByText('+36 Equipment Bonus to Positive Spell Power')
  const statRow = card.querySelector('.detail-card__section .hover-card-row')!
  expect(card.querySelector('.detail-card__name')!.compareDocumentPosition(verboseName) & 4).toBe(4)
  expect(verboseName.compareDocumentPosition(statRow) & 4).toBe(4)
})

const sectionKeysByKind: Record<string, string[]> = {
  item: ['description', 'stats', 'enchantments', 'sources'],
  augment: ['description', 'enchantment-lines', 'damage'],
  bonus: ['granted-stats', 'found-on'],
  quest: ['items'],
  set: ['set-bonuses', 'items'],
  adventurePack: ['items'],
  questChain: ['quests', 'items'],
  saga: ['quests', 'items'],
  craftingSystem: ['recipes'],
  vendor: ['items'],
  event: ['items'],
}

it('keeps all item fact values equal when the item belongs to a set', () => {
  const item = toItem(capturedRing as ApiItemDetail)
  const pane = render(<ItemDetailCard item={item} />)
  const paneValues = [...pane.container.querySelectorAll('.detail-card__fact > div')].map(
    (fact) => fact.textContent,
  )
  expect(paneValues).toEqual(['10', 'Ring'])
  pane.unmount()
  const hover = render(<ItemHoverCard item={item} />)
  expect(
    [...hover.container.querySelectorAll('.detail-card__fact > div')].map(
      (fact) => fact.textContent,
    ),
  ).toEqual(paneValues)
})

it.each([
  [
    'adventurePack',
    'Adventure pack',
    3,
    'Magic of Myth Drannor',
    'Bastard Sword of the Fallen Age',
  ],
  ['questChain', 'Quest chain', 1, 'The Lost Seekers', "Acrobat's Ring"],
  ['saga', 'Saga', 1, 'The Haunting of Saltmarsh', 'Black Pearl Ring'],
  ['craftingSystem', 'Crafting system', 1, 'Slave Lords Crafting', 'Charisma +5'],
  ['vendor', 'Vendor', 1, 'Morten Edgewright', 'Epic Ethereal Bastard Sword'],
  ['event', 'Event', 1, 'Treasure of Crystal Cove', "Admiral's Tricorne"],
] as const)('shows a %s source card with its yields', (kind, label, slug, name, yieldName) => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <ReferenceName
        card={{ kind, slug: slugFromPathSegment(`test-${slug}`)!, name }}
        hasInlineText={false}
      >
        {name}
      </ReferenceName>
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByText(name))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  expect(card.querySelector('.detail-card__kicker-row .section-label')).toHaveTextContent(label)
  expect(card).toHaveAttribute('data-kind', kind)
  expect(card).toHaveTextContent(name)
  expect(card).toHaveTextContent(yieldName)
  expect(card.querySelector('.resources-hover-row')).toHaveClass('hover-card-row')
})

it('opens an item yielded by a pack', () => {
  vi.useFakeTimers()
  const openItem = vi.fn()
  render(
    <HoverCardProvider>
      <ReferenceName
        card={{
          kind: 'adventurePack',
          slug: slugFromPathSegment('test-3')!,
          name: 'Magic of Myth Drannor',
          onOpenItem: openItem,
        }}
        hasInlineText={false}
      >
        Pack
      </ReferenceName>
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByText('Pack'))
  act(() => vi.advanceTimersByTime(120))
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: /Bastard Sword of the Fallen Age/,
    }),
  )
  expect(openItem).toHaveBeenCalledWith(adventurePack.items[0].slug, adventurePack.items[0].name)
})

it.each([
  ['challengePack', 5, 'Vaults of the Artificers'],
  ['starter', null, 'Starter gear at level 15'],
  ['vendor', null, 'Unknown vendor'],
] as const)('shows a hint card for %s without requesting source detail', (kind, slug, name) => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <ReferenceName
        card={sourceNameCard({
          kind,
          slug: slug === null ? null : slugFromPathSegment(`test-${slug}`)!,
          name,
          wikiUrl: null,
        })}
        hasInlineText={false}
      >
        Source
      </ReferenceName>
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByText('Source'))
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getByRole('tooltip')).toHaveTextContent(name)
  expect(within(screen.getByRole('tooltip')).getByRole('link')).toBeInTheDocument()
})

afterEach(() => {
  cleanup()
  hasItemDamage = false
  hasItemEffectInAugment = false
  failedHoverKind = null
  pendingHoverKind = null
  effectVocabularyDetail = riposteDetail
  vi.useRealTimers()
})

it('shows just the epic level when a quest has no heroic level', () => {
  render(<QuestDetailCard questSlug={slugFromPathSegment('epic-only')!} />)
  expect(screen.getByText('Level').parentElement?.textContent).toBe('Level30')
})
it('leaves no empty facts or separator next to a name with no level', () => {
  const source = toQuestChain(questChain)
  const { container } = render(
    <SourceDetailCard source={{ ...source, quests: [{ ...source.quests[0], level: null }] }} />,
  )
  const row = container.querySelector('[data-section-key="quests"] .resources-source-item-row')!
  expect(row.textContent).toBe(source.quests[0].name)
  expect(row.querySelector('.resources-source-item-details')).toBeNull()
})

it('keeps embedded bonus details under the same kind word while loading', () => {
  const effect = toItem(capturedItem as ApiItemDetail).effects[0]
  effectVocabularyDetail = charismaDetail
  pendingHoverKind = 'effect'
  const view = render(<BonusHoverCard effect={effect} />)
  const kicker = view.container.querySelector('.detail-card__kicker-row')!
  expect(kicker.textContent).toBe('Enchantment')
  expect(kicker.querySelector('.section-label')).toBeInTheDocument()
  expect(view.container.querySelector('.detail-card__name')).toHaveTextContent('Charisma')
  expect(view.container.querySelector('.detail-card__facts')).toHaveTextContent('Value+8')
  expect(view.container.querySelector('.detail-card__body')).toHaveTextContent('Enhancement')
  expect(readFileSync('src/components/DetailCard/DetailCard.css', 'utf8')).toMatch(
    /\.detail-card--hover\s*\{[^}]*--detail-card-kicker-row-height:\s*var\(--space-4\)/,
  )

  pendingHoverKind = null
  view.rerender(<BonusHoverCard effect={effect} />)
  expect(kicker).toHaveTextContent('Enchantment')
  expect(view.container.querySelector('.detail-card__facts')).toHaveTextContent('Value+8')
})

it('keeps a bonus without embedded data in the shared loading shell', () => {
  pendingHoverKind = 'effect'
  const { container } = render(<BonusHoverCard detailSlug={riposteDetail.slug} />)
  expect(container.querySelector('.detail-card__kicker-row')?.textContent).toBe('Enchantment')
  expect(container.querySelector('.detail-card__facts')).toBeNull()
  expect(container.querySelector('.detail-card__body')).toHaveTextContent('Loading bonus…')
})

it('keeps a related set error in the item card section list', () => {
  failedHoverKind = 'set'
  render(<ItemHoverContent itemSlug={slugFromPathSegment('test-7716')!} />)
  expect(
    screen.getByText('Something went wrong on our side.').closest('.detail-card__body'),
  ).toBeInTheDocument()
})

it.each([
  ['item', () => <ItemHoverContent itemSlug={slugFromPathSegment('test-7716')!} />],
  ['augment', () => <AugmentHoverCard augmentSlug={slugFromPathSegment('test-77')!} />],
  ['quest', () => <QuestHoverCard questSlug={slugFromPathSegment('test-7')!} />],
  ['set', () => <SetHoverCard setSlug={slugFromPathSegment('test-6')!} />],
] as const)('keeps the %s loading state inside its detail shell', (kind, card) => {
  pendingHoverKind = kind
  const { container } = render(card())
  expect(container.querySelector('.detail-card__header')).toBeInTheDocument()
  expect(container.querySelector('.detail-card__facts')).toBeNull()
  expect(container.querySelector('.detail-card__body')).toHaveTextContent(/Loading/)
})

it.each([
  ['item', () => <ItemHoverContent itemSlug={slugFromPathSegment('test-7716')!} />],
  ['augment', () => <AugmentHoverCard augmentSlug={slugFromPathSegment('test-77')!} />],
  ['quest', () => <QuestHoverCard questSlug={slugFromPathSegment('test-7')!} />],
  ['set', () => <SetHoverCard setSlug={slugFromPathSegment('test-6')!} />],
  ['effect', () => <BonusHoverCard detailSlug={riposteDetail.slug} />],
] as const)('keeps the %s error inside its detail shell', (kind, card) => {
  failedHoverKind = kind
  const { container } = render(card())
  expect(container.querySelector('.detail-card__header')).toBeInTheDocument()
  expect(container.querySelector('.detail-card__body')).toHaveTextContent(
    'Something went wrong on our side.',
  )
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
})

it.each([
  ['adventurePack', 'Magic of Myth Drannor'],
  ['questChain', 'The Lost Seekers'],
  ['saga', 'A Saga'],
  ['craftingSystem', 'Crafting'],
  ['vendor', 'Vendor'],
  ['event', 'Event'],
] as const)('keeps %s loading inside a labelled source shell', (kind, name) => {
  vi.useFakeTimers()
  pendingHoverKind = 'source'
  render(
    <HoverCardProvider>
      <ReferenceName
        card={{ kind, slug: slugFromPathSegment('test-2')!, name }}
        hasInlineText={false}
      >
        {name}
      </ReferenceName>
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByText(name))
  act(() => vi.advanceTimersByTime(720))
  const card = screen.getByRole('dialog')
  expect(card.querySelector('.detail-card__header')).toBeInTheDocument()
  expect(card.querySelector('.detail-card__facts')).toBeNull()
  expect(card.querySelector('.detail-card__body')).toHaveTextContent('Loading source…')
})

it('shows a quest’s pack, raid flag, and unique loot item, then opens that item', () => {
  vi.useFakeTimers()
  const openItem = vi.fn()
  render(
    <HoverCardProvider>
      <ReferenceName
        card={{ kind: 'quest', slug: slugFromPathSegment('test-7')!, onOpenItem: openItem }}
        hasInlineText={false}
      >
        Quest
      </ReferenceName>
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByText('Quest'))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  expect(card).toHaveTextContent('The Storm')
  expect(card.querySelector('.detail-card__kicker-row')).toHaveTextContent('Quest')
  expect(card.querySelector('.detail-card__facts')).toHaveTextContent('Level10 / 30')
  expect(card.querySelector('.detail-card__facts')).toHaveTextContent('PackStorm Pack')
  expect(card.querySelector('.detail-card__facts')).toHaveTextContent('PatronHouse Storm')
  expect(within(card).getAllByText('Storm Blade')).toHaveLength(1)
  expect(card.querySelector('.resources-hover-row')).toHaveClass('hover-card-row')
  fireEvent.click(within(card).getByRole('button', { name: /Storm Blade/ }))
  expect(openItem).toHaveBeenCalledWith('test-11', 'Storm Blade')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it.each(['pane', 'hover'] as const)(
  'matches each Galrias offer and its price on both %s cards',
  (variant) => {
    const source = toVendor(galrias)
    const vendorView = render(
      cardForVariant(
        variant,
        <SourceDetailCard source={source} />,
        <SourceHoverCard source={source} />,
      ),
    )
    const prices = expandedRows('Items').map((row) => row.textContent)
    expect(prices).toHaveLength(galrias.items.length)
    vendorView.unmount()
    render(
      cardForVariant(
        variant,
        <QuestDetailCard questSlug={relic.slug} />,
        <QuestHoverCard questSlug={relic.slug} />,
      ),
    )
    expect(expandedRows(galrias.name).map((row) => row.textContent)).toEqual(prices)
    expect(expandedRows('Drops here').map((row) => cardNameIn(row).textContent)).toEqual(
      relic.items.filter((row) => !row.vendor).map((row) => row.name),
    )
  },
)

function checkItemOpener(
  dialog: HTMLElement,
  item: { slug: Slug; name: string },
  onOpenItem: OpenItem,
): void {
  fireEvent.click(within(dialog).getByRole('button', { name: item.name }))
  expect(onOpenItem).toHaveBeenCalledExactlyOnceWith(item.slug, item.name)
  expect(navigateMock).not.toHaveBeenCalled()
}

for (const variant of ['pane', 'hover'] as const) {
  it.each([
    { kind: 'quest', label: 'Quest', absent: 'Event', vendor: galrias, place: relic },
    {
      kind: 'event',
      label: 'Event',
      absent: 'Quest',
      vendor: {
        ...galrias,
        ...exchange.vendor!,
        quest: null,
        event: { slug: anniversary.slug, name: anniversary.name },
      },
      place: anniversary,
    },
  ])(
    `links the $kind location on the ${variant} vendor card and opens its item with the caller`,
    ({ kind, label, absent, vendor, place }) => {
      vi.useFakeTimers()
      const source = toVendor(vendor)
      const onOpenItem = vi.fn()
      navigateMock.mockClear()
      render(
        <HoverCardProvider>
          {cardForVariant(
            variant,
            <SourceDetailCard source={source} onOpenItem={onOpenItem} />,
            <SourceHoverCard source={source} onOpenItem={onOpenItem} />,
          )}
        </HoverCardProvider>,
      )
      expect(screen.queryByText(absent)).toBeNull()
      const fact = screen.getByText(label).parentElement!
      fireEvent.click(within(fact).getByRole('button', { name: place.name }))
      const dialog = screen.getByRole('dialog')
      expect(dialog).toHaveAttribute('data-kind', kind)
      expect(dialog.querySelector('.detail-card__name')).toHaveTextContent(place.name)
      const item = place.items.find((row) => !row.vendor)!
      checkItemOpener(dialog, item, onOpenItem)
    },
  )
}

it('shows neither place for Steps Obliss', () => {
  render(<SourceDetailCard source={toVendor(stepsVendor as ApiVendorDetail)} />)
  expect(screen.queryByText('Event')).toBeNull()
  expect(screen.queryByText('Quest')).toBeNull()
})

it('opens the vendor from the heading over quest offers', () => {
  vi.useFakeTimers()
  const onOpenItem = vi.fn()
  navigateMock.mockClear()
  render(
    <HoverCardProvider>
      <QuestDetailCard questSlug={relic.slug} onOpenItem={onOpenItem} />
    </HoverCardProvider>,
  )
  const heading = screen.getByRole('heading', { name: galrias.name })
  fireEvent.click(within(heading).getByRole('button'))
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveAttribute('data-kind', 'vendor')
  expect(dialog.querySelector('.detail-card__name')).toHaveTextContent(galrias.name)
  checkItemOpener(dialog, galrias.items[0], onOpenItem)
})

it('keeps both vendor folds independent on a quest hover card without duplicate keys', () => {
  const errors = vi.spyOn(console, 'error')
  render(<QuestHoverCard questSlug={twoVendorQuest.slug} />)
  const [smith, trader] = [galrias.name, exchange.vendor!.name].map((name) =>
    within(screen.getByRole('heading', { name }).closest('section')!),
  )
  const item = galrias.items[5]
  fireEvent.click(smith.getByRole('button', { name: /more$/ }))
  expect(smith.getByText(item.name)).toBeVisible()
  expect(trader.queryByText(item.name)).toBeNull()
  fireEvent.click(trader.getByRole('button', { name: /more$/ }))
  expect(trader.getByText(item.name)).toBeVisible()
  fireEvent.click(smith.getByRole('button', { name: 'Show less' }))
  expect(smith.queryByText(item.name)).toBeNull()
  expect(trader.getByText(item.name)).toBeVisible()
  expect(errors).not.toHaveBeenCalled()
  errors.mockRestore()
})

it.each([false, true])(
  'counts distinct Anniversary rewards and folds each list with a shared item: %s',
  (isShared) => {
    const rewards = anniversary.items.filter((row) => !row.vendor)
    const items = [...anniversary.items]
    if (isShared) items.push({ ...rewards[0], vendor: exchange.vendor, price: exchange.price })
    const sold = items.filter((row) => row.vendor)
    const source = toEvent({ ...anniversary, items })
    const { container } = render(<SourceHoverCard source={source} />)
    expect(container.querySelector('.detail-card__facts')).toHaveTextContent(
      `Items${anniversary.item_count}`,
    )
    const slugs = new Set(
      [...source.items, ...source.vendorOffers.flatMap((offer) => offer.items)].map(
        (row) => row.slug,
      ),
    )
    for (const [heading, rows] of [
      ['Rewards', rewards],
      [exchange.vendor!.name, sold],
    ] as const) {
      const section = screen.getByRole('heading', { name: heading }).closest('section')!
      expect(section.querySelectorAll('.resources-source-item-row')).toHaveLength(5)
      expect(
        within(section).getByRole('button', { name: `+${rows.length - 5} more` }),
      ).toBeVisible()
      expect(
        expandedRows(heading).map((row) => cardNameIn(row.firstElementChild!).textContent),
      ).toEqual(rows.map((row) => row.name))
    }
    expect(slugs.size).toBe(anniversary.item_count)
  },
)

function expandedRows(heading: string): Element[] {
  const section = screen.getByRole('heading', { name: heading }).closest('section')!
  const more = within(section).queryByRole('button', { name: /^\+\d+ more$/ })
  if (more) fireEvent.click(more)
  return [...section.querySelectorAll('.resources-source-item-row')]
}

for (const variant of ['pane', 'hover'] as const) {
  const quest = cardForVariant(
    variant,
    <QuestDetailCard questSlug={ruins.slug} />,
    <QuestHoverCard questSlug={ruins.slug} />,
  )
  it(`a quest's drops show only gear slot and ML in the ${variant} card`, () => {
    expect(ruins.items.some((item) => item.chest)).toBe(true)
    expect(ruins.items.some((item) => item.is_rare)).toBe(true)
    render(quest)
    expect(expandedRows('Drops here').map((row) => row.textContent)).toEqual(
      ruins.items.map((item) => `${item.name}${item.slot}, ML ${item.minimum_level}`),
    )
  })
  it(`a quest's augments show only name and ML in the ${variant} card`, () => {
    expect(ruins.augments.some((item) => item.chest)).toBe(true)
    expect(ruins.augments.some((item) => item.is_rare)).toBe(true)
    render(quest)
    expect(expandedRows('Augments').map((row) => row.textContent)).toEqual(
      ruins.augments.map((item) => `${item.name}ML ${item.min_level}`),
    )
  })
  it(`lists Snowpeaks augments and both counts in the ${variant} card`, () => {
    const source = toEvent(snowpeaks)
    const { container } = render(
      cardForVariant(
        variant,
        <SourceDetailCard source={source} />,
        <SourceHoverCard source={source} />,
      ),
    )
    expect(pieceNames('Augments')).toEqual(snowpeaks.augments.map((row) => row.name))
    expect(container.querySelector('.detail-card__facts')).toHaveTextContent(
      `Items${snowpeaks.item_count}Augments${snowpeaks.augment_count}`,
    )
  })
  it(`lists every Vecna augment with level and chest in the ${variant} card`, () => {
    const source = toAdventurePack(vecna)
    render(
      cardForVariant(
        variant,
        <SourceDetailCard source={source} />,
        <SourceHoverCard source={source} />,
      ),
    )
    expect(expandedRows('Augments').map((row) => row.textContent)).toEqual(
      vecna.augments.map((row) => `${row.name}ML ${row.min_level}, Any end chest`),
    )
  })
}

it('keeps separate pack rows for two chests without repeating keys', () => {
  const errors = vi.spyOn(console, 'error')
  const first = adventurePack.items[0]
  const source = toAdventurePack({
    ...adventurePack,
    items: [first, { ...first, chest: 'other chest' }],
  })
  render(<SourceDetailCard source={source} />)
  expect(pieceNames('Items')).toEqual([first.name, first.name])
  expect(expandedRows('Items')[1]).toHaveTextContent('Other chest')
  expect(errors).not.toHaveBeenCalled()
  errors.mockRestore()
})

it('keeps a zero item count and omits empty augment headings and counts', () => {
  render(<SourceDetailCard source={toEvent({ ...event, items: [], item_count: 0 })} />)
  expect(screen.getByText('Items').parentElement).toHaveTextContent('Items0')
  expect(screen.queryByText('Augments')).toBeNull()
})

function pieceNames(heading: 'Items' | 'Augments'): (string | null)[] {
  const section = screen.getByRole('heading', { name: heading }).closest('section')!
  return [...section.querySelectorAll('.resources-source-item-row')].map(
    (row) => cardNameIn(row).textContent,
  )
}

it('keeps the augment visible before and after opening the long item list in a set hover card', () => {
  const { items, augments, slug } = dreadIslesCurse
  expect(items.length).toBeGreaterThan(5)
  const { container } = render(<SetHoverCard setSlug={slug} />)
  expect(container.querySelector('.detail-card__fact')?.textContent).toBe(
    `Pieces${items.length + augments.length}`,
  )
  const augment = screen.getByRole('button', { name: augments[0].name })
  const itemNames = items.map((item) => item.name)
  const augmentNames = augments.map((piece) => piece.name)
  expect(pieceNames('Items')).toEqual(itemNames.slice(0, 5))
  expect(pieceNames('Augments')).toEqual(augmentNames)
  const itemSection = screen.getByRole('heading', { name: 'Items' }).closest('section')!
  const more = within(itemSection).getByRole('button', { name: `+${items.length - 5} more` })
  expect(more.compareDocumentPosition(augment) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  fireEvent.click(more)
  expect(pieceNames('Items')).toEqual(itemNames)
  expect(pieceNames('Augments')).toEqual(augmentNames)
})

for (const [variant, Card] of [
  ['pane', SetDetailCard],
  ['hover', SetHoverCard],
] as const) {
  it(`counts both kinds and lists items before augments in the ${variant} set card`, () => {
    const { items, augments, slug } = dreadStalker
    const { container } = render(<Card setSlug={slug} />)
    expect(container.querySelector('.detail-card__fact')?.textContent).toBe(
      `Pieces${items.length + augments.length}`,
    )
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['Set bonuses', 'Items', 'Augments'])
    expect(pieceNames('Items')).toEqual(items.map((item) => item.name))
    expect(pieceNames('Augments')).toEqual(augments.map((augment) => augment.name))
    expect(screen.queryByRole('button', { name: /\+\d+ more/ })).toBeNull()
    const [augment] = augments
    const piece = screen
      .getByRole('button', { name: augment.name })
      .closest('.resources-source-item-row')!
    expect([...piece.children].map((part) => part.textContent)).toEqual([
      augment.name,
      `ML ${augment.min_level}`,
    ])
  })

  it(`counts and lists only augments for Ethereal in the ${variant} card`, () => {
    const { container } = render(<Card setSlug={ethereal.slug} />)
    const names = ethereal.augments.map((augment) => augment.name)
    expect(container.querySelector('.detail-card__fact')?.textContent).toBe(`Pieces${names.length}`)
    expect(screen.queryByRole('heading', { name: 'Items' })).toBeNull()
    if (variant === 'hover') {
      expect(pieceNames('Augments')).toEqual(names.slice(0, 5))
      fireEvent.click(screen.getByRole('button', { name: `+${names.length - 5} more` }))
    }
    expect(pieceNames('Augments')).toEqual(names)
  })

  it(`omits the Pieces fact and both empty piece lists in the ${variant} card`, () => {
    const { container } = render(<Card setSlug={emptySet.slug} />)
    expect(within(container).queryByText('Pieces')).toBeNull()
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['Set bonuses'])
  })

  it(`opens an augment piece only from its name in the ${variant} card`, () => {
    vi.useFakeTimers()
    const openItem = vi.fn()
    render(
      <HoverCardProvider>
        <Card setSlug={ethereal.slug} onOpenItem={openItem} />
      </HoverCardProvider>,
    )
    const piece = ethereal.augments[0]
    const name = screen.getByRole('button', { name: piece.name })
    const row = name.closest('.resources-source-item-row')!
    expect([...row.querySelectorAll('a, button, [tabindex]')]).toEqual([name])
    for (const part of [row, ...row.querySelectorAll('*')]) {
      if (name.contains(part)) continue
      fireEvent.mouseOver(part)
      act(() => vi.advanceTimersByTime(260))
      fireEvent.click(part)
      expect(screen.queryByRole('dialog')).toBeNull()
      fireEvent.mouseOut(part)
    }
    fireEvent.mouseOver(name)
    act(() => vi.advanceTimersByTime(260))
    expect(screen.getByRole('dialog')).toHaveTextContent(piece.name)
    fireEvent.click(name)
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(name)
    expect(screen.getByRole('dialog')).toHaveTextContent(piece.name)
    expect(openItem).not.toHaveBeenCalled()
  })
}

it('shows captured set pieces and tier bonuses', () => {
  vi.useFakeTimers()
  const openItem = vi.fn()
  const setDetail = toSetDetail(capturedSet as ApiSetDetail)
  render(
    <HoverCardProvider>
      <EffectListFullView entries={setEffectRows(setDetail, null, openItem)} />
    </HoverCardProvider>,
  )
  const setBand = screen.getByRole('row', { name: /Devoted Heart/ })
  fireEvent.mouseEnter(setBand)
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  expect(card).toHaveTextContent('2 pieces')
  expect(card).toHaveTextContent('Positive Spell Power')
  expect(card.querySelector('.resources-set-tier')).toHaveClass('hover-card-row')
  fireEvent.click(within(card).getByRole('button', { name: /Devoted Goggles/ }))
  expect(openItem).toHaveBeenCalledWith(capturedSet.items[0].slug, capturedSet.items[0].name)
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.keyDown(document, { key: 'Tab' })
  act(() => setBand.focus())
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.keyDown(setBand, { key: 'Escape' })
  expect(setBand).toHaveFocus()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it.each(['set', 'quest', 'source'] as const)(
  'shows an actionable error in a failed %s hover card',
  (kind) => {
    vi.useFakeTimers()
    failedHoverKind = kind
    render(
      <HoverCardProvider>
        {kind === 'set' ? (
          <EffectListFullView entries={setEffectRows(toSetDetail(capturedSet as ApiSetDetail))} />
        ) : kind === 'quest' ? (
          <ReferenceName
            card={{ kind: 'quest', slug: slugFromPathSegment('test-7')! }}
            hasInlineText={false}
          >
            Quest
          </ReferenceName>
        ) : (
          <ReferenceName
            card={{
              kind: 'adventurePack',
              slug: slugFromPathSegment('test-3')!,
              name: 'Magic of Myth Drannor',
            }}
            hasInlineText={false}
          >
            Source
          </ReferenceName>
        )}
      </HoverCardProvider>,
    )
    fireEvent.mouseEnter(
      kind === 'set'
        ? screen.getByRole('row', { name: /Devoted Heart/ })
        : screen.getByText(kind === 'quest' ? 'Quest' : 'Source'),
    )
    act(() => vi.advanceTimersByTime(120))
    const card = within(screen.getByRole('dialog'))
    expect(
      card.getByText('Something went wrong on our side.').closest('.detail-card'),
    ).toBeInTheDocument()
    expect(card.getByText('Something went wrong on our side.')).toBeInTheDocument()
    expect(card.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(card.getByRole('link', { name: 'Report a bug' })).toBeInTheDocument()
  },
)

it('shows an actionable error in a failed bonus hover card', () => {
  failedHoverKind = 'effect'
  render(<BonusHoverCard detailSlug={riposteDetail.slug} />)
  expect(screen.getByText('Something went wrong on our side.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Report a bug' })).toBeInTheDocument()
  expect(screen.queryByText('Bonus unavailable')).toBeNull()
})

it.each([
  [
    'item',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <ItemDetailCard item={toItem(capturedItem as ApiItemDetail)} />,
        <ItemHoverCard item={toItem(capturedItem as ApiItemDetail)} />,
      ),
    ['ML', 'Gear slot'],
    ['Obtained from'],
  ],
  [
    'augment',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <AugmentDetailCard augmentSlug={slugFromPathSegment('test-77')!} />,
        <AugmentHoverCard augmentSlug={slugFromPathSegment('test-77')!} />,
      ),
    ['ML', 'Slots'],
    ['Enchantments', 'Damage'],
  ],
  [
    'bonus',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <BonusDetailCard detailSlug={riposteDetail.slug} />,
        <BonusHoverCard detailSlug={riposteDetail.slug} />,
      ),
    ['Value'],
    ['Stats', 'Found on'],
  ],
  [
    'quest',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <QuestDetailCard questSlug={slugFromPathSegment('test-7')!} />,
        <QuestHoverCard questSlug={slugFromPathSegment('test-7')!} />,
      ),
    ['Level', 'Pack', 'Patron', 'Raid'],
    ['Drops here'],
  ],
  [
    'set',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SetDetailCard setSlug={slugFromPathSegment('test-6')!} />,
        <SetHoverCard setSlug={slugFromPathSegment('test-6')!} />,
      ),
    ['Pieces', 'Bonus tiers'],
    ['Set bonuses', 'Items'],
  ],
  [
    'adventurePack',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toAdventurePack(adventurePack)} />,
        <SourceHoverCard source={toAdventurePack(adventurePack)} />,
      ),
    ['Free to play'],
    ['Items'],
  ],
  [
    'questChain',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toQuestChain(questChain)} />,
        <SourceHoverCard source={toQuestChain(questChain)} />,
      ),
    [],
    ['Quests', 'Rewards'],
  ],
  [
    'saga',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toSaga(saga)} />,
        <SourceHoverCard source={toSaga(saga)} />,
      ),
    ['Pack'],
    ['Quests', 'Rewards'],
  ],
  [
    'craftingSystem',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toCraftingSystem(craftingSystem as ApiCraftingSystemDetail)} />,
        <SourceHoverCard source={toCraftingSystem(craftingSystem as ApiCraftingSystemDetail)} />,
      ),
    ['Pack', 'NPC', 'Ingredients'],
    ['Recipes'],
  ],
  [
    'vendor',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toVendor(vendor as ApiVendorDetail)} />,
        <SourceHoverCard source={toVendor(vendor as ApiVendorDetail)} />,
      ),
    ['Pack', 'Location'],
    ['Items'],
  ],
  [
    'event',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toEvent(event)} />,
        <SourceHoverCard source={toEvent(event)} />,
      ),
    ['Items'],
    ['Rewards'],
  ],
] as const)(
  'keeps the %s section and fact contract in both variants',
  (kind, card, facts, sections) => {
    const pane = render(card('pane'))
    const paneCard = pane.container.querySelector('.detail-card')!
    expect(
      [...paneCard.querySelectorAll('.detail-card__facts .section-label')].map(
        (label) => label.textContent,
      ),
    ).toEqual(facts)
    expect(
      [...paneCard.querySelectorAll('.detail-card__section > .section-label')].map(
        (heading) => heading.textContent,
      ),
    ).toEqual(sections)
    const paneFactValues = [...paneCard.querySelectorAll('.detail-card__fact > div')].map(
      (fact) => fact.textContent,
    )
    expect(
      [...paneCard.querySelectorAll('.detail-card__section')].map((section) =>
        section.getAttribute('data-section-key'),
      ),
    ).toEqual(sectionKeysByKind[kind])
    pane.unmount()
    const hover = render(card('hover'))
    const hoverCard = hover.container.querySelector('.detail-card')!
    expect(
      [...hoverCard.querySelectorAll('.detail-card__facts .section-label')].map(
        (label) => label.textContent,
      ),
    ).toEqual(facts)
    expect(
      [...hoverCard.querySelectorAll('.detail-card__section > .section-label')].map(
        (heading) => heading.textContent,
      ),
    ).toEqual(sections)
    expect(
      [...hoverCard.querySelectorAll('.detail-card__fact > div')].map((fact) => fact.textContent),
    ).toEqual(paneFactValues)
    expect(
      [...hoverCard.querySelectorAll('.detail-card__section')].map((section) =>
        section.getAttribute('data-section-key'),
      ),
    ).toEqual(sectionKeysByKind[kind])
  },
)

const sectionEntryFields: Record<string, Record<string, string[]>> = {
  item: {
    description: [capturedItem.description],
    stats: ['Gold'],
    enchantments: ['Charisma', 'Enhancement', '+8'],
    sources: [
      'Friends in Low Places',
      'End chest',
      'Level 16 / 26',
      'Shadowfell Conspiracy',
      'Purple Dragon Knights',
      'Shadow Over Wheloon',
      'Chain end reward',
    ],
  },
  augment: {
    'enchantment-lines': ['Physical Resistance Rating', 'Artifact', '+10'],
    damage: ['Electric'],
    description: [capturedAugment.description],
  },
  bonus: {
    'granted-stats': ['Armor Class', 'Saving Throws'],
    'found-on': [
      'Items',
      riposteDetail.items.total.toLocaleString('en-US'),
      'Augments',
      'Set tiers',
    ],
  },
  quest: { items: ['Storm Blade', 'Main Hand', 'ML 20'] },
  set: {
    items: ['Devoted Goggles', 'Goggles', 'ML 1'],
    'set-bonuses': ['Positive Spell Power', 'Equipment', '+36'],
  },
  adventurePack: {
    items: ['Bastard Sword of the Fallen Age', 'Main Hand', 'ML 13', 'Any end chest'],
  },
  questChain: {
    quests: ["The Kobold's Den: Clan Gnashtooth", 'Level 3'],
    items: ["Acrobat's Ring", 'Ring', 'ML 3'],
  },
  saga: {
    quests: ['Back to Basics', 'Level 3'],
    items: ['Black Pearl Ring', 'Ring', 'ML 29', 'Epic'],
  },
  craftingSystem: { recipes: ['Attributes +5', 'Charisma +5', 'Dexterity +5', '+3 more'] },
  vendor: {
    items: ['Epic Ethereal Bastard Sword', 'Main Hand', 'ML 20', '1 × Epic Ethereal Ingot'],
  },
  event: { items: ["Admiral's Tricorne", 'Head', 'ML 1'] },
}

it.each([
  [
    'item',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <ItemDetailCard item={toItem(capturedItem as ApiItemDetail)} />,
        <ItemHoverCard item={toItem(capturedItem as ApiItemDetail)} />,
      ),
  ],
  [
    'augment',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <AugmentDetailCard augmentSlug={slugFromPathSegment('test-77')!} />,
        <AugmentHoverCard augmentSlug={slugFromPathSegment('test-77')!} />,
      ),
  ],
  [
    'bonus',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <BonusDetailCard detailSlug={riposteDetail.slug} />,
        <BonusHoverCard detailSlug={riposteDetail.slug} />,
      ),
  ],
  [
    'quest',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <QuestDetailCard questSlug={slugFromPathSegment('test-7')!} />,
        <QuestHoverCard questSlug={slugFromPathSegment('test-7')!} />,
      ),
  ],
  [
    'set',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SetDetailCard setSlug={slugFromPathSegment('test-6')!} />,
        <SetHoverCard setSlug={slugFromPathSegment('test-6')!} />,
      ),
  ],
  [
    'adventurePack',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toAdventurePack(adventurePack)} />,
        <SourceHoverCard source={toAdventurePack(adventurePack)} />,
      ),
  ],
  [
    'questChain',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toQuestChain(questChain)} />,
        <SourceHoverCard source={toQuestChain(questChain)} />,
      ),
  ],
  [
    'saga',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toSaga(saga)} />,
        <SourceHoverCard source={toSaga(saga)} />,
      ),
  ],
  [
    'craftingSystem',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toCraftingSystem(craftingSystem as ApiCraftingSystemDetail)} />,
        <SourceHoverCard source={toCraftingSystem(craftingSystem as ApiCraftingSystemDetail)} />,
      ),
  ],
  [
    'vendor',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toVendor(vendor as ApiVendorDetail)} />,
        <SourceHoverCard source={toVendor(vendor as ApiVendorDetail)} />,
      ),
  ],
  [
    'event',
    (variant: 'pane' | 'hover') =>
      cardForVariant(
        variant,
        <SourceDetailCard source={toEvent(event)} />,
        <SourceHoverCard source={toEvent(event)} />,
      ),
  ],
] as const)('keeps every %s section entry field in both views', (kind, card) => {
  for (const variant of ['pane', 'hover'] as const) {
    const view = render(card(variant))
    const sections = [...view.container.querySelectorAll('.detail-card__section')]
    for (const [sectionKey, fields] of Object.entries(sectionEntryFields[kind])) {
      const section = sections.find(
        (candidate) => candidate.getAttribute('data-section-key') === sectionKey,
      )
      expect(section, `${kind} ${variant} ${sectionKey}`).toBeDefined()
      for (const control of section?.querySelectorAll(
        ':scope > .fold__line .fold__control, .detail-stats > .fold__line .fold__control, .resources-effect-ledger .fold__control',
      ) ?? [])
        fireEvent.click(control)
      for (const field of fields)
        expect(section?.textContent, `${kind} ${variant} ${sectionKey}: ${field}`).toContain(field)
    }
    view.unmount()
  }
})

it('opens one bonus card contract from an item table and an augment row', () => {
  vi.useFakeTimers()
  hasItemEffectInAugment = true
  const itemView = render(
    <HoverCardProvider>
      <ItemDetailCard item={toItem(capturedItem as ApiItemDetail)} />
    </HoverCardProvider>,
  )
  const itemRow = screen.getByRole('row', { name: /Charisma Enhancement \+8/ })
  fireEvent.mouseEnter(cardNameIn(itemRow))
  act(() => vi.advanceTimersByTime(120))
  const itemBonusCard = screen.getByRole('dialog').querySelector('.detail-card')!
  const itemFacts = [...itemBonusCard.querySelectorAll('.detail-card__fact')].map(
    (fact) => fact.textContent,
  )
  const itemHeadings = [
    ...itemBonusCard.querySelectorAll('.detail-card__section > .section-label'),
  ].map((heading) => heading.textContent)
  itemView.unmount()

  render(
    <HoverCardProvider>
      <AugmentDetailCard augmentSlug={slugFromPathSegment('test-77')!} />
    </HoverCardProvider>,
  )
  const augmentRow = screen.getByText('Charisma').closest('.resources-hover-effect-row')!
  fireEvent.mouseEnter(cardNameIn(augmentRow))
  act(() => vi.advanceTimersByTime(120))
  const augmentBonusCard = screen.getByRole('dialog').querySelector('.detail-card')!
  expect(
    [...augmentBonusCard.querySelectorAll('.detail-card__fact')].map((fact) => fact.textContent),
  ).toEqual(itemFacts)
  expect(
    [...augmentBonusCard.querySelectorAll('.detail-card__section > .section-label')].map(
      (heading) => heading.textContent,
    ),
  ).toEqual(itemHeadings)
  expect(augmentBonusCard.querySelector('.detail-card__body')?.textContent).toContain('Charisma')
})

const [acceptedItems] = toVendor(stepsVendor as ApiVendorDetail).itemLists
const ITEM_LISTS: { place: string; heading: string; cards: CardPair }[] = [
  {
    place: 'a quest vendor',
    heading: galrias.name,
    cards: {
      pane: (onOpenItem) => <QuestDetailCard questSlug={relic.slug} onOpenItem={onOpenItem} />,
      hover: (onOpenItem) => <QuestHoverCard questSlug={relic.slug} onOpenItem={onOpenItem} />,
    },
  },
  {
    place: 'a quest',
    heading: 'Drops here',
    cards: {
      pane: (onOpenItem) => (
        <QuestDetailCard questSlug={capturedSet.slug} onOpenItem={onOpenItem} />
      ),
      hover: (onOpenItem) => (
        <QuestHoverCard questSlug={capturedSet.slug} onOpenItem={onOpenItem} />
      ),
    },
  },
  ...[
    { place: 'a pack', heading: 'Items', source: toAdventurePack(adventurePack) },
    { place: 'a vendor', heading: 'Items', source: toVendor(stepsVendor as ApiVendorDetail) },
    { place: 'an event', heading: 'Rewards', source: toEvent(event) },
    { place: 'an event vendor', heading: exchange.vendor!.name, source: toEvent(anniversary) },
    { place: 'a quest chain', heading: 'Rewards', source: toQuestChain(questChain) },
    { place: 'a saga', heading: 'Rewards', source: toSaga(saga) },
  ].map(({ source, ...list }) => ({
    ...list,
    cards: {
      pane: (onOpenItem: OpenItem) => <SourceDetailCard source={source} onOpenItem={onOpenItem} />,
      hover: (onOpenItem: OpenItem) => <SourceHoverCard source={source} onOpenItem={onOpenItem} />,
    },
  })),
  {
    place: 'a set',
    heading: 'Items',
    cards: {
      pane: (onOpenItem) => <SetDetailCard setSlug={capturedSet.slug} onOpenItem={onOpenItem} />,
      hover: (onOpenItem) => <SetHoverCard setSlug={capturedSet.slug} onOpenItem={onOpenItem} />,
    },
  },
  {
    place: 'an item list',
    heading: 'Any of these items',
    cards: {
      pane: (onOpenItem) => <ItemListDetailCard list={acceptedItems} onOpenItem={onOpenItem} />,
      hover: (onOpenItem) => <ItemListHoverCard list={acceptedItems} onOpenItem={onOpenItem} />,
    },
  },
]
type CardPair = Record<'pane' | 'hover', (onOpenItem: OpenItem) => JSX.Element>

it.each(
  ITEM_LISTS.flatMap((list) =>
    (['pane', 'hover'] as const).map((variant) => ({ ...list, variant })),
  ),
)(
  'opens an item, and its tooltip, only from its name in $heading of $place in the $variant card',
  ({ heading, cards, variant, place }) => {
    vi.useFakeTimers()
    const onOpenItem = vi.fn()
    render(<HoverCardProvider>{cards[variant](onOpenItem)}</HoverCardProvider>)
    const section = screen.getByRole('heading', { name: heading }).closest('section')!
    const rows = [...section.querySelectorAll('.resources-source-item-row')]
    expect(rows.length).toBeGreaterThan(0)
    for (const [index, row] of rows.entries()) {
      const name = cardNameIn(row.firstElementChild!)
      expect(name.tagName).toBe('BUTTON')
      const prices =
        place === 'a vendor'
          ? stepsVendor.items[index].price.filter((line) => line.kind === 'item_list')
          : []
      const links = [...row.querySelectorAll('.cost-line__name .resources-hover-anchor')]
      expect(links.map((link) => link.textContent)).toEqual(prices.map((line) => line.name))
      expect([...row.querySelectorAll('a, button, [tabindex]')]).toEqual([name, ...links])
      expect(row.matches('button, [tabindex], .focus-ring-row')).toBe(false)
    }
    const openCard = (): HTMLElement | null =>
      document.querySelector('.hover-card[data-kind="item"]')
    const isCardOpenOver = (element: Element): boolean => {
      fireEvent.mouseEnter(element)
      act(() => vi.advanceTimersByTime(260))
      const isOpen = openCard() !== null
      fireEvent.mouseLeave(element)
      return isOpen
    }
    for (const row of rows.slice(0, 5)) {
      const name = cardNameIn(row.firstElementChild!)
      const besideName = [row, ...row.querySelectorAll('*')].filter((part) => !name.contains(part))
      for (const part of besideName) {
        expect(isCardOpenOver(part), part.outerHTML).toBe(false)
        fireEvent.click(part)
      }
      expect(onOpenItem).not.toHaveBeenCalled()
      expect(isCardOpenOver(name)).toBe(true)
      fireEvent.mouseEnter(name)
      act(() => vi.advanceTimersByTime(260))
      fireEvent.click(name)
      expect(onOpenItem.mock.calls).toEqual([[expect.any(String), name.textContent]])
      expect(openCard()).toBeNull()
      onOpenItem.mockClear()
      act(() => vi.runAllTimers())
      fireEvent.mouseLeave(name)
    }
  },
)

it.each([
  { place: 'vendor item', isVendor: true, isAugment: false },
  { place: 'vendor augment', isVendor: true, isAugment: true },
  { place: 'quest item', isVendor: false, isAugment: false },
  { place: 'quest augment', isVendor: false, isAugment: true },
])(
  'opens the Steps Obliss list price on a $place from the cached owner without fetching',
  ({ isVendor, isAugment }) => {
    vi.useFakeTimers()
    const { slug, name, family, is_rare: isRare } = snowpeaks.augments[0]
    const source = toVendor({
      ...(stepsVendor as ApiVendorDetail),
      augment_count: 1,
      augments: [
        {
          slug,
          name,
          family,
          is_rare: isRare,
          min_level: null,
          price: stepsQuest.augments[0].price,
        },
      ],
    })
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
    client.setQueryData(['sources', 'vendor', source.slug], source)
    const fetchQuery = vi.spyOn(client, 'fetchQuery')
    const onOpenItem = vi.fn()
    const { container } = render(
      <QueryClientProvider client={client}>
        <HoverCardProvider>
          {isVendor ? (
            <SourceDetailCard source={source} onOpenItem={onOpenItem} />
          ) : (
            <QuestDetailCard questSlug={stepsQuest.slug} onOpenItem={onOpenItem} />
          )}
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    const key = isVendor ? (isAugment ? 'augments' : 'items') : 'vendor-offers'
    const rows = container.querySelectorAll(
      `[data-section-key="${key}"] .resources-source-item-row`,
    )
    if (isVendor && isAugment) {
      expect(screen.getByRole('heading', { name: 'Augments' })).toBeVisible()
      expect([...rows].map((row) => cardNameIn(row.firstElementChild!).textContent)).toEqual([name])
      expect(rows[0].querySelector('[data-card-piece="list-facts"]')).toBeNull()
    }
    if (!isVendor) {
      expect(screen.queryByText('Drops here')).toBeNull()
      expect(screen.queryByText('Augments')).toBeNull()
      expect([...rows].map((row) => cardNameIn(row.firstElementChild!).textContent)).toEqual([
        listOffer.name,
        stepsQuest.augments[0].name,
      ])
    }
    const price = rows[!isVendor && isAugment ? 1 : 0].querySelector(
      '.cost-line__name .resources-hover-anchor',
    )
    expect(price).toBeInTheDocument()
    const line = stepsVendor.items[0].price[0]
    const list = stepsVendor.item_lists.find((list) => list.slug === line.slug)!
    fireEvent.mouseEnter(price!)
    act(() => vi.advanceTimersByTime(120))
    const card = screen.getByRole('dialog')
    expect(card).toHaveAttribute('data-kind', 'itemList')
    expect(card.querySelector('.detail-card__name')).toHaveTextContent(list.name)
    expect(fetchQuery).not.toHaveBeenCalled()
    const [member] = list.items
    fireEvent.click(within(card).getByRole('button', { name: member.name }))
    expect(onOpenItem).toHaveBeenCalledWith(member.slug, member.name)
  },
)

it.each(['pane', 'hover'] as const)(
  'opens each accepted list once outside the item buttons in the %s vendor card',
  (variant) => {
    vi.useFakeTimers()
    const source = toVendor(stepsVendor as ApiVendorDetail)
    const client = new QueryClient()
    client.setQueryData(['sources', 'vendor', source.slug], source)
    const { container } = render(
      <QueryClientProvider client={client}>
        <HoverCardProvider>
          {cardForVariant(
            variant,
            <SourceDetailCard source={source} />,
            <SourceHoverCard source={source} />,
          )}
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    const section = screen.getByText('Accepted items').closest('.detail-card__section')!
    const rows = [...section.querySelectorAll('.resources-hover-row')]
    expect(rows.map((row) => [...row.children].map((cell) => cell.textContent))).toEqual(
      stepsVendor.item_lists.map((list) => [list.name, `${list.items.length} items`]),
    )
    expect(section.querySelectorAll('.resources-hover-anchor')).toHaveLength(
      stepsVendor.item_lists.length,
    )
    expect(container.querySelector('button .resources-hover-anchor, button a')).toBeNull()
    rows.forEach((row, index) => {
      const anchor = row.querySelector<HTMLElement>('.resources-hover-anchor')!
      expect(anchor).toHaveAttribute('tabindex', '0')
      fireEvent.keyDown(document, { key: 'Tab' })
      act(() => anchor.focus())
      act(() => vi.advanceTimersByTime(120))
      const card = screen.getByRole('dialog')
      expect(card.querySelector('.detail-card__name')).toHaveTextContent(
        stepsVendor.item_lists[index].name,
      )
      expect(card.querySelector('.detail-card__fact')?.textContent?.slice('Items'.length)).toBe(
        row.lastElementChild?.textContent?.replace(/ items?$/, ''),
      )
      fireEvent.keyDown(anchor, { key: 'Escape' })
      act(() => anchor.blur())
    })
  },
)

it.each(['pane', 'hover'] as const)(
  'puts each captured Steps Obliss price below its item details in the %s card',
  (variant) => {
    const source = toVendor(stepsVendor as ApiVendorDetail)
    const { container } = render(
      cardForVariant(
        variant,
        <SourceDetailCard source={source} />,
        <SourceHoverCard source={source} />,
      ),
    )
    const moreItems = screen.queryByRole('button', { name: /\+\d+ more/ })
    if (moreItems) fireEvent.click(moreItems)
    const rows = container.querySelectorAll('[data-section-key="items"] .resources-source-item-row')
    expect(rows).toHaveLength(stepsVendor.items.length)
    rows.forEach((row, index) => {
      const price = row.querySelector('.cost-line-list')
      if (stepsVendor.items[index].price.length === 0) {
        expect(price).toBeNull()
      } else {
        expect(price?.parentElement).toBe(row)
        expect(row.lastElementChild).toBe(price)
        expect(
          Array.from(price!.querySelectorAll('.cost-line'), (line) => line.textContent),
        ).toEqual(stepsVendor.items[index].price.map((line) => `${line.quantity} × ${line.name}`))
      }
      expect(row.querySelector('.resources-source-item-details .cost-line-list')).toBeNull()
      expect(row.querySelector('a')).toBeNull()
    })
  },
)

it.each(['pane', 'hover'] as const)(
  'lists the level and chest of a pack’s item beside its name in the %s card',
  (variant) => {
    const source = toAdventurePack(adventurePack)
    const { container } = render(
      cardForVariant(
        variant,
        <SourceDetailCard source={source} />,
        <SourceHoverCard source={source} />,
      ),
    )
    const [item] = adventurePack.items
    expect(container.querySelector('.resources-source-item-details')?.textContent).toBe(
      `${item.slot}, ML ${item.minimum_level}, Any end chest${item.is_rare ? ', Rare' : ''}`,
    )
  },
)

it.each(['pane', 'hover'] as const)(
  'renders every captured vendor price in the %s card',
  (variant) => {
    const source = toVendor(vendor as ApiVendorDetail)
    const { container } = render(
      cardForVariant(
        variant,
        <SourceDetailCard source={source} />,
        <SourceHoverCard source={source} />,
      ),
    )
    const moreItems = screen.queryByRole('button', { name: /\+\d+ more/ })
    if (moreItems) fireEvent.click(moreItems)
    expect(screen.queryByText('Accepted items')).not.toBeInTheDocument()
    const rows = container.querySelectorAll('[data-section-key="items"] .resources-hover-row')
    expect(
      Array.from(rows, (row) => ({
        name: row.firstElementChild?.textContent,
        price: Array.from(row.querySelectorAll('.cost-line'), (line) => line.textContent),
      })),
    ).toEqual(
      vendor.items.map((item) => ({
        name: item.name,
        price: item.price.map((line) => `${line.quantity} × ${line.name}`),
      })),
    )
  },
)

it.each([SetDetailCard, SetHoverCard])(
  'renders a captured set without an icon safely in either card',
  (Card) => {
    expect(capturedNullIconSet.icon).toBeNull()
    const { container } = render(<Card setSlug={capturedNullIconSet.slug} />)
    expect(screen.getByRole('heading', { name: capturedNullIconSet.name })).toBeInTheDocument()
    expect(screen.getByText('Rune Arm Spell Focus')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  },
)
