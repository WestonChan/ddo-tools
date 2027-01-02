import {
  itemSlots,
  itemSlotCollections,
  toItem,
  toAugmentSummary,
  toItemSummary,
  toItemMatch,
  type SlotOption,
} from '../../queries/items'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import { HoverCardProvider } from '../../../../components'
import { augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import type {
  ApiItemDetail,
  ApiAugment,
  ApiItemRow,
  ApiSetDetail,
  ApiItemMatch,
} from '../../../../lib/api'

import wisdomBonus from '../../queries/fixtures/search-chieftain-wisdom-bonus.json'
import strengthBonus from '../../queries/fixtures/search-chieftain-strength-bonus.json'
import festiveBonus from '../../queries/fixtures/search-chieftain-festive-bonus.json'
import insightBonus from '../../queries/fixtures/search-chieftain-insight-bonus.json'
import meleePowerBonus from '../../queries/fixtures/search-chieftain-melee-power-bonus.json'
import futureSet from '../../queries/fixtures/search-chieftain-future-set.json'
import wisdomDiplomacy from '../../queries/fixtures/search-chieftain-wisdom-diplomacy.json'
import strengthDiplomacy from '../../queries/fixtures/search-chieftain-strength-diplomacy.json'
import sharedChoice from '../../queries/fixtures/search-chieftain-shared-choice.json'
import sorceryMatch from '../../queries/fixtures/items-match-slave-lords-sorcery.json'
import chieftainBonuses from '../../queries/fixtures/items-match-chieftain-bonuses.json'
import collectiveMatch from '../../queries/fixtures/items-match-collective-sight-crafting.json'
import strengthMatch from '../../queries/fixtures/items-match-strength-page.json'
import strengthFullMatch from '../../queries/fixtures/items-match-strength-full-page.json'
import setTierMatch from '../../queries/fixtures/items-match-adversion-set-tier.json'
import slaveLordsMatch from '../../queries/fixtures/items-match-slavelords-set.json'
import materialMatch from '../../queries/fixtures/items-match-material-set.json'
import quarterstaff from '../../queries/fixtures/item-1-quarterstaff-of-lesser-halfling-bane.json'
import adherentSet from '../../queries/fixtures/set-adherent-of-the-mists-set-heroic.json'
import { toSetDetail } from '../../queries/sets'
import collectiveSightResponse from '../../queries/fixtures/item-legendary-collective-sight.json'
import slaveLordsResponse from '../../queries/fixtures/item-legendary-symbol-of-the-slave-lords.json'
import scepterResponse from '../../queries/fixtures/item-magistrates-scepter-level-28.json'
import untoldResponse from '../../queries/fixtures/item-untold-crack-in-the-sky.json'
import gemResponse from '../../queries/fixtures/item-gem-of-many-facets.json'
import eclipseResponse from '../../queries/fixtures/item-the-eclipse-itself.json'
import endurance from '../../queries/fixtures/augments-slavelords-endurance.json'
import constitution from '../../queries/fixtures/augments-slavelords-constitution.json'
import setAugmentsResponse from '../../queries/fixtures/augments-page-slavelords-set-bonus.json'
import { ItemDetailCard, ItemHoverCard } from './ResourceCard'
import { slotName } from './slotName'
import { itemSlotRows, itemEffectRows, setEffectRows, type EffectRow } from './effectRows'
import { GALLERY_SPECIMENS } from '../../dev/gallerySpecimens'
import { effectRowCard } from './effectRowCard'
import { nameHoverCard } from './referenceCards'
import {
  GALLERY_SLOT_EXAMPLES,
  GALLERY_ITEMS,
  GALLERY_SETS,
  GALLERY_FILLED_SOCKET_PICKS,
  gallerySourceDetail,
  galleryItemBySlug,
  gallerySlug,
} from '../../dev/galleryItems'
import { sourceDetailQueryOptions } from '../../queries/useItems'
import { GalleryQueryClient } from '../../dev/GalleryQueryClient'
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it.each([
  ...GALLERY_SLOT_EXAMPLES,
  {
    title: 'All filled slot shapes',
    item: galleryItemBySlug(gallerySlug('filled-sockets')),
    socketPicks: GALLERY_FILLED_SOCKET_PICKS,
  },
])(
  'agrees on affordances and opening for $title in preview and read-only cards',
  async ({ item, socketPicks }) => {
    const rows = [...itemEffectRows({ effects: item.effects }), ...itemSlotRows(item, socketPicks)]
    for (const kind of ['preview', 'readonly'] as const) {
      const input = {
        kind,
        picks: socketPicks,
        choose: vi.fn(),
        chooseRecipe: vi.fn(),
        clear: vi.fn(),
        clearAll: vi.fn(),
      }
      const view = render(
        <QueryClientProvider client={new GalleryQueryClient()}>
          <ItemDetailCard item={item} socketPicks={input} />
        </QueryClientProvider>,
      )
      for (const row of rows.filter((row) => !row.headingKind)) {
        const element = view.container.querySelector<HTMLElement>(`[data-row-key="${row.key}"]`)!
        const slot = row.socket?.definition
        const authoredSlot = itemSlots(item).find(
          (candidate) => `socket-${candidate.sortOrder}` === row.key,
        )
        const hasOptionSet = Boolean(authoredSlot?.optionSetSlug)
        const hasOptions = Boolean(authoredSlot?.options.length)
        const canOpen =
          kind === 'preview' &&
          !!slot &&
          (slot.kind === 'augment_socket' ||
            (slot.kind === 'crafting_slot' &&
              !!slot.craftingSystem &&
              (!hasOptionSet || hasOptions)) ||
            (slot.kind === 'random_effect' && hasOptionSet && hasOptions))
        expect(element.classList.contains('ledger-row--actionable'), row.key).toBe(canOpen)
        expect(element.hasAttribute('aria-expanded'), row.key).toBe(canOpen)
        expect(element.querySelector('.fold-arrow') !== null, row.key).toBe(canOpen)
        if (canOpen) expect(element).toHaveAttribute('aria-description', 'Opens a list of choices')
        await userEvent.click(element)
        expect(document.querySelector('.resources-socket-picker') !== null, row.key).toBe(canOpen)
        if (canOpen) {
          expect(element).toHaveAttribute('aria-expanded', 'true')
          await userEvent.click(element)
          expect(document.querySelector('.resources-socket-picker')).toBeNull()
          expect(element).toHaveAttribute('aria-expanded', 'false')
        }
      }
      view.unmount()
    }
  },
)

it.each([
  { page: endurance, kind: 'set' },
  { page: constitution, kind: 'bonus' },
])('marks the picked set row for a $kind match', ({ page }) => {
  const augment = toAugmentSummary(apiFixture(page.augments[0]) as ApiAugment)
  const item = toItem(apiFixture(slaveLordsResponse) as ApiItemDetail)
  const slot = item.craftingSlots.find((slot) => augment.slots.includes(slot.label))!
  const key = `socket-${slot.sortOrder}`
  const picks = new Map([[key, { kind: 'augment' as const, augment, recipePosition: 0 }]])
  const rows = itemSlotRows(item, picks, null, new Map([[key, augment.matched]]))
  const setRows = rows.filter((row) => row.choicePart === 'set')
  expect(setRows.map((row) => row.hasMatch)).toEqual([true])
  expect(itemSlotRows(item, picks).flatMap((row) => row.filterValues ?? [])).toEqual([])
})

it('takes own and set-tier highlights from served positions, independent of effect names', () => {
  const item = toItem(apiFixture(quarterstaff) as ApiItemDetail)
  const captured = apiFixture(
    strengthMatch.items.find((row) => row.slug === item.slug)!,
  ) as ApiItemRow
  expect(captured).toBeDefined()
  const match = toItemSummary(apiFixture(captured) as ApiItemRow).matched
  const effects = item.effects.map((effect) => ({ ...effect, name: 'The same display name' }))
  const rows = itemEffectRows({ effects, itemMatch: match })
  expect(rows.map((row) => !!row.hasMatch)).toEqual(
    effects.map((_, position) => captured.matched!.effects.includes(position)),
  )
  expect(itemEffectRows({ effects }).some((row) => !!row.hasMatch)).toBe(false)
  const set = toSetDetail(apiFixture(adherentSet) as ApiSetDetail)
  const tierEvidence = setTierMatch.items[0].matched.set_tiers
  expect(tierEvidence.some((tier) => tier.set_slug === set.slug)).toBe(true)
  const setRows = setEffectRows(
    set,
    toItemSummary(apiFixture(setTierMatch.items[0]) as ApiItemRow).matched,
  )
  for (const tier of set.tiers) {
    const evidence = tierEvidence.find(
      (entry) => entry.set_slug === set.slug && entry.tier === tier.equippedCount,
    )
    const effects = setRows.filter(
      (row) => row.effect && row.key.startsWith(`set-${set.slug}-tier-${tier.equippedCount}-`),
    )
    expect(effects.map((row) => !!row.hasMatch)).toEqual(
      tier.effects.map((_, position) => evidence?.effects.includes(position) ?? false),
    )
  }
})
const capturedItems = [
  collectiveSightResponse,
  slaveLordsResponse,
  scepterResponse,
  untoldResponse,
  gemResponse,
  eclipseResponse,
].map((response) => toItem(apiFixture(response) as ApiItemDetail))
describe.each([
  ['pane', ItemDetailCard],
  ['hover', ItemHoverCard],
] as const)('%s socket rows', (_variant, Card) => {
  it.each([
    [slaveLordsResponse, slaveLordsMatch.items[0], false],
    [materialMatch.items[0], materialMatch.items[0], true],
  ] as const)(
    'names a matching set only when it differs from its choice',
    (detail, captured, hasDistinctSetName) => {
      const item = toItem(apiFixture(detail) as ApiItemDetail)
      const itemMatch = toItemMatch(apiFixture(captured.matched) as ApiItemMatch)
      const { container } = render(<Card item={item} itemMatch={itemMatch} />)
      for (const socket of captured.matched.crafting_slots) {
        const { name } = socket.first
        const setName = socket.first.matched.sets[0].name
        expect(setName !== name).toBe(hasDistinctSetName)
        const description = container.querySelector(
          `[data-row-key="socket-${socket.sort_order}"] .resources-socket-description`,
        )
        const firstLabel = hasDistinctSetName ? `${name}: ${setName}` : name
        expect(description?.textContent).toBe(
          `can take ${firstLabel}${socket.count > 1 ? ` and ${socket.count - 1} more` : ''}`,
        )
      }
    },
  )
  it.each([
    ['same words', wisdomBonus, true],
    ['different words', strengthBonus, false],
    ['partial overlap', festiveBonus, false],
    ['a bonus type the named choice lacks', insightBonus, false],
    ['a longer stat name', meleePowerBonus, false],
    ['a set name', futureSet, false],
  ] as const)(
    'leaves out a filter’s part only when the search’s choice explains it (%s)',
    (_, response, isExplained) => {
      const captured = response.items[0]
      const item = toItem(apiFixture(captured) as ApiItemDetail)
      const itemMatch = toItemMatch(apiFixture(captured.matched) as ApiItemMatch)
      const { container } = render(<Card item={item} itemMatch={itemMatch} />)
      const search = captured.matched.search.augment_sockets[0]
      const filter = captured.matched.augment_sockets[0]
      const description = container.querySelector(
        `[data-row-key="socket-${search.sort_order}"] .resources-socket-description`,
      )
      const expected = [
        search.first.name + (search.count > 1 ? ` and ${search.count - 1} more` : ''),
      ]
      if (!isExplained)
        expected.push(
          [filter.first.name, filter.first.matching_names.join(', ')].filter(Boolean).join(': ') +
            (filter.count > 1 ? ` and ${filter.count - 1} more` : ''),
        )
      expect(description?.textContent).toBe(`can take ${expected.join(', ')}`)
    },
  )
  it.each([
    [
      'one the item lacks',
      wisdomDiplomacy,
      '+2 Festive Wisdom and 8 more, Sapphire of Good Luck + 1: Diplomacy and 13 more',
    ],
    [
      'two the item lacks',
      strengthDiplomacy,
      '+2 Festive Wisdom and 8 more, Globe of Imperial Blood: Strength, Sapphire of Good Luck + 1: Diplomacy and 12 more',
    ],
    [
      'one the search names too',
      sharedChoice,
      'Sapphire of Good Luck + 1: Diplomacy, Globe of Imperial Blood: Strength and 12 more',
    ],
  ] as const)(
    'names the choices that met the filters when every filter must match (%s)',
    (_, response, choices) => {
      const captured = response.items[0]
      const item = toItem(apiFixture(captured) as ApiItemDetail)
      const itemMatch = toItemMatch(apiFixture(captured.matched) as ApiItemMatch)
      const { container } = render(<Card item={item} itemMatch={itemMatch} />)
      const [slot] = captured.matched.augment_sockets
      expect(
        container.querySelector(
          `[data-row-key="socket-${slot.sort_order}"] .resources-socket-description`,
        )?.textContent,
      ).toBe(`can take ${choices}`)
    },
  )
  it('marks a set filter on the choice that carries the set', () => {
    const captured = sorceryMatch.items[0]
    const item = toItem(apiFixture(captured) as ApiItemDetail)
    const itemMatch = toItemMatch(apiFixture(captured.matched) as ApiItemMatch)
    const { container } = render(<Card item={item} itemMatch={itemMatch} />)
    const description = container.querySelector(
      `[data-row-key="socket-${captured.matched.crafting_slots[0].sort_order}"] .resources-socket-description`,
    )!
    expect(description.textContent).toBe('can take Legendary Slavelords Sorcery and 1 more')
    expect(
      [...description.querySelectorAll('mark')].map((mark) => mark.textContent).join(' '),
    ).toBe('Legendary Slavelords Sorcery')
  })
  it('marks only the bonuses supplied by the first choice even when the item also grants them', () => {
    const captured = chieftainBonuses.items[0]
    const item = toItem(apiFixture(captured) as ApiItemDetail)
    const itemMatch = toItemMatch(apiFixture(captured.matched) as ApiItemMatch)
    const { container } = render(<Card item={item} itemMatch={itemMatch} />)
    const slot = captured.matched.augment_sockets[0]
    const description = container.querySelector(
      `[data-row-key="socket-${slot.sort_order}"] .resources-socket-description`,
    )!
    expect(description).toHaveTextContent(
      `can take ${slot.first.name}: Wisdom, Strength and ${slot.count - 1} more`,
    )
    expect([...description.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual([
      'Wisdom',
      'Strength',
    ])
  })
  it('marks only the empty sockets named by the served match and clears them with no match', () => {
    const item = capturedItems[0]
    const matched = toItemSummary(apiFixture(collectiveMatch.items[0]) as ApiItemRow).matched
    const { container, rerender } = render(
      <Card item={item} itemMatch={matched} matchParameters={{ bonus: ['Constitution'] }} />,
    )
    for (const socket of collectiveMatch.items[0].matched.crafting_slots) {
      const row = container.querySelector(`[data-row-key="socket-${socket.sort_order}"]`)!
      expect(row?.querySelector('mark')).not.toBeNull()
      expect(row).toHaveTextContent(`can take ${socket.first.name}`)
    }
    expect(container.querySelectorAll('.ledger-row:has(mark)')).toHaveLength(
      collectiveMatch.items[0].matched.crafting_slots.length,
    )
    rerender(<Card item={item} itemMatch={null} matchParameters={{ bonus: ['Constitution'] }} />)
    expect(container.querySelectorAll('.ledger-row:has(mark)')).toHaveLength(0)
    expect(container).not.toHaveTextContent('can take')
    expect(container.querySelector('.resources-effect-ledger mark')).toBeNull()
  })
  it('names the first color augment and the remaining count from the full-view match', () => {
    const captured = strengthFullMatch.items.find((row) =>
      row.matched.augment_sockets.some((socket) => socket.count > 1),
    )!
    const item = toItem(apiFixture(captured) as ApiItemDetail)
    const itemMatch = toItemMatch(apiFixture(captured.matched) as ApiItemMatch)
    const { container } = render(<Card item={item} itemMatch={itemMatch} />)
    for (const socket of captured.matched.augment_sockets) {
      const row = container.querySelector(`[data-row-key="socket-${socket.sort_order}"]`)!
      expect(row?.querySelector('mark')).not.toBeNull()
      expect(row).toHaveTextContent(
        `can take ${socket.first.name}: Strength and ${socket.count - 1} more`,
      )
    }
  })
  it('leaves picked socket rows unmarked until their choices supply match evidence', () => {
    const item = capturedItems[0]
    const socket = itemSlots(item).find(
      (slot) => slot.sortOrder === collectiveMatch.items[0].matched.crafting_slots[0].sort_order,
    )!
    const position = collectiveMatch.items[0].matched.crafting_slots[0].first.position
    const pick = {
      kind: 'option' as const,
      option: socket.options[position],
      position,
      recipePosition: 0,
    }
    const itemMatch = toItemSummary(apiFixture(collectiveMatch.items[0]) as ApiItemRow).matched
    const { container } = render(
      <Card
        item={item}
        itemMatch={itemMatch}
        socketPicks={{ kind: 'readonly', picks: new Map([[`socket-${socket.sortOrder}`, pick]]) }}
      />,
    )
    const row = container.querySelector(`[data-row-key="socket-${socket.sortOrder}"]`)!
    expect(row?.querySelector('mark')).toBeNull()
    expect(row).not.toHaveTextContent('can take')
  })
  it.each([...capturedItems, galleryItemBySlug(gallerySlug('socketed-bracers'))])(
    'opens only served crafting headings of $name and keeps the item callback',
    (item) => {
      vi.useFakeTimers()
      const client = new GalleryQueryClient()
      const systems = new Map(
        item.craftingSlots.flatMap((slot) =>
          slot.craftingSystem ? [[slot.craftingSystem.slug, slot.craftingSystem] as const] : [],
        ),
      )
      for (const system of systems.values())
        client.setQueryData(
          sourceDetailQueryOptions('craftingSystem', system.slug).queryKey,
          gallerySourceDetail('craftingSystem', system.slug, system.name),
        )
      const onOpenItem = vi.fn()
      const { container } = render(
        <QueryClientProvider client={client}>
          <HoverCardProvider>
            <Card item={item} onOpenItem={onOpenItem} />
          </HoverCardProvider>
        </QueryClientProvider>,
      )
      const section = container.querySelector('[data-section-key="enchantments"]')!
      const expand = section.querySelector('.resources-effect-ledger > .fold__line .fold__control')
      if (expand) fireEvent.click(expand)
      const headings = section.querySelectorAll('[data-row-key^="slots-"]')
      expect(headings.length).toBeGreaterThan(0)
      expect(
        section.querySelectorAll('[data-row-key^="slots-"] .resources-hover-anchor'),
      ).toHaveLength(systems.size)
      for (const system of systems.values()) {
        const heading = section.querySelector('[data-row-key="slots-' + system.slug + '"]')!
        expect(heading).not.toHaveAttribute('data-hover-card-kind')
        const link = within(heading as HTMLElement).getByRole('button', { name: system.name })
        fireEvent.mouseEnter(link)
        act(() => vi.advanceTimersByTime(120))
        const card = screen.getByRole('dialog')
        expect(card).toHaveAttribute('data-kind', 'craftingSystem')
        expect(card.querySelector('.detail-card__name')).toHaveTextContent(system.name)
        const [member] = client.getQueryData(
          sourceDetailQueryOptions('craftingSystem', system.slug).queryKey,
        )!.items
        if (system.slug === gallerySlug('gallery-forge')) {
          expect(member).toBeDefined()
          fireEvent.click(
            within(card.querySelector<HTMLElement>('[data-section-key="items"]')!).getByRole(
              'button',
              { name: member.name },
            ),
          )
          expect(onOpenItem).toHaveBeenCalledWith(member.slug, member.name)
        } else fireEvent.click(link)
        fireEvent.mouseLeave(link)
      }
    },
  )
  it.each(capturedItems)(
    'places every socket of $name after its effects, outside the header',
    (item) => {
      const { container } = render(
        <HoverCardProvider>
          <Card item={item} />
        </HoverCardProvider>,
      )
      expect(container.querySelector('.detail-card__header')).not.toHaveTextContent('Augments')
      const section = container.querySelector<HTMLElement>('[data-section-key="enchantments"]')!
      const heading = section.querySelector('.ledger-row--subheading')!
      for (const socket of itemSlots(item)) {
        const row = section.querySelector<HTMLElement>(
          `[data-row-key="socket-${socket.sortOrder}"]`,
        )!
        expect(row.querySelector('.resources-effect-name__text')!.firstChild!.textContent).toBe(
          socket.kind === 'augment_socket' ? `Empty ${slotName(socket)}` : slotName(socket),
        )
        if (socket.kind === 'augment_socket')
          expect(row).toHaveAccessibleName(`Empty ${slotName(socket)}`)
        expect(heading.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        expect(row).toHaveAttribute('data-row-key', `socket-${socket.sortOrder}`)
        expect(row.querySelector('.augment-slot-symbol') !== null).toBe(
          Boolean(
            augmentSlotSymbol(
              socket.kind === 'augment_socket' ? 'standard' : 'crafting',
              socket.label,
            ),
          ),
        )
        expect(within(row).queryByRole('button')).toBeNull()
        if (socket.optionSetSlug)
          expect(row.querySelector('.resources-socket-description')?.textContent).toBe(
            socket.notCraftingReason ??
              `${socket.options.length} ${socket.options.length === 1 ? 'choice' : 'choices'}`,
          )
      }
      expect(container.querySelector('.resources-augment-slots')).toBeNull()
      expect(container.querySelector('.resources-augment-candidates')).toBeNull()
    },
  )
  it('takes filled rows only from the picks input, with each multi-line choice kept together', () => {
    const item = capturedItems[2]
    const socket = itemSlots(item).find((socket) =>
      socket.options.some((option) => option.effects.length > 1),
    )!
    const position = socket.options.findIndex((option) => option.effects.length > 1)
    const option = socket.options[position]
    const socketPicks = new Map([
      [
        `socket-${socket.sortOrder}`,
        { kind: 'option' as const, position, option, recipePosition: 0 },
      ],
    ])
    const { container, rerender } = render(
      <Card item={item} socketPicks={{ kind: 'readonly', picks: socketPicks }} />,
    )
    const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-row-key]'))
    const index = rows.findIndex((row) => row.dataset.rowKey === `socket-${socket.sortOrder}`)
    expect(rows[index]).toHaveTextContent(option.name)
    expect(rows[index].querySelector('.resources-socket-description')?.textContent).toBe(
      slotName(socket),
    )
    for (const [position, effect] of option.effects.entries())
      expect(rows[index + position + 1]).toHaveTextContent(effect.name)
    expect(
      within(rows[index])
        .getAllByRole('cell')
        .slice(1)
        .map((cell) => cell.textContent),
    ).toEqual(['', ''])
    rerender(<Card item={item} />)
    expect(
      container.querySelector(`[data-row-key="socket-${socket.sortOrder}"]`),
    ).toHaveTextContent(slotName(socket))
  })
  it('puts a set-only augment’s set below its name', () => {
    const item = capturedItems[1]
    const augment = toAugmentSummary(apiFixture(setAugmentsResponse).augments[0] as ApiAugment)
    const socket = itemSlots(item).find((socket) => augment.slots.includes(socket.label))!
    const socketPicks = new Map([
      [`socket-${socket.sortOrder}`, { kind: 'augment' as const, augment, recipePosition: 0 }],
    ])
    const { container } = render(
      <Card item={item} socketPicks={{ kind: 'readonly', picks: socketPicks }} />,
    )
    const row = container.querySelector<HTMLElement>(`[data-row-key="socket-${socket.sortOrder}"]`)!
    expect(row).toHaveTextContent(augment.name)
    expect(
      within(row)
        .getAllByRole('cell')
        .slice(1)
        .map((cell) => cell.textContent),
    ).toEqual(['', ''])
    const setRow = row.nextElementSibling as HTMLElement
    expect(setRow).toHaveAttribute('data-row-key', `socket-${socket.sortOrder}/set-0`)
    expect(setRow).toHaveAttribute('data-hover-card-kind', 'set')
    expect(
      within(setRow)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([augment.sets[0].name, 'Set bonus', ''])
  })
  it.each([
    { grantCount: 1, item: capturedItems[3] },
    { grantCount: 2, item: capturedItems[5] },
  ])(
    'places $grantCount granted sockets directly after their choice on $item.name and ignores orphaned picks',
    ({ grantCount, item }) => {
      const grantsSockets = (option: SlotOption): boolean =>
        option.grantedSockets.length === grantCount
      const socket = itemSlots(item).find((socket) => socket.options.some(grantsSockets))!
      const position = socket.options.findIndex(grantsSockets)
      const option = socket.options[position]
      const key = `socket-${socket.sortOrder}`
      const socketPicks = new Map([
        [key, { kind: 'option' as const, position, option, recipePosition: 0 }],
      ])
      const { container, rerender } = render(
        <Card item={item} socketPicks={{ kind: 'readonly', picks: socketPicks }} />,
      )
      const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-row-key]'))
      const index = rows.findIndex((row) => row.dataset.rowKey === key)
      for (const [position, grant] of option.grantedSockets.entries()) {
        expect(rows[index + position + 1]).toHaveAttribute(
          'data-row-key',
          `${key}/grant-${position}`,
        )
        expect(
          rows[index + position + 1].querySelector('.resources-effect-name__text')!.textContent,
        ).toBe(`Empty ${slotName(grant)}`)
      }
      rerender(
        <Card
          item={item}
          socketPicks={{
            kind: 'readonly',
            picks: new Map([[`${key}/grant-0`, socketPicks.get(key)!]]),
          }}
        />,
      )
      expect(container.querySelector(`[data-row-key="${key}/grant-0"]`)).toBeNull()
    },
  )
  it('shows sockets without effects, and omits the heading when there are no sockets', () => {
    const item = { ...capturedItems[0], effects: [], enhancementBonus: null }
    const { container, rerender } = render(<Card item={item} />)
    expect(container.querySelectorAll('[data-row-key^="socket-"]')).toHaveLength(
      itemSlots(item).length,
    )
    rerender(<Card item={{ ...item, ...itemSlotCollections([]) }} />)
    expect(container.querySelector('[data-section-key="enchantments"]')).toBeNull()
  })
  it('reports an empty option set only when the item serves one', () => {
    const socket = itemSlots(capturedItems[0]).find((socket) => socket.optionSetSlug)!
    const item = { ...capturedItems[0], ...itemSlotCollections([{ ...socket, options: [] }]) }
    const { container } = render(<Card item={item} />)
    expect(
      container.querySelector(`[data-row-key="socket-${socket.sortOrder}"]`),
    ).toHaveTextContent('No choices served')
  })
})
it('keeps the shipped symbol order, repeated symbols and original word order', () => {
  const inputLabels = [
    ['crafting', 'crafting: variant'],
    ['standard', 'sun'],
    ['standard', 'blue'],
    ['dino', 'isle of dread: set bonus'],
    ['dino', 'isle of dread: artifact fang'],
    ['standard', 'red'],
    ['lamordia', 'lamordia: melancholic'],
    ['standard', 'moon'],
    ['standard', 'colorless'],
    ['standard', 'orange'],
    ['standard', 'purple'],
    ['standard', 'green'],
    ['standard', 'yellow'],
  ]
  const item = {
    ...capturedItems[0],
    ...itemSlotCollections(
      inputLabels.map(([family, label], sortOrder) => ({
        ...itemSlots(capturedItems[0])[0],
        kind: family === 'standard' ? ('augment_socket' as const) : ('crafting_slot' as const),
        label,
        sortOrder,
      })),
    ),
  }
  expect(
    itemSlotRows(item)
      .filter((row) => row.headingKind === null)
      .map((row) => row.key),
  ).toEqual([2, 5, 12, 11, 10, 9, 8, 1, 7, 0, 3, 4, 6].map((position) => `socket-${position}`))
})
it('accounts for each gallery row with a reference, a cardless reason or a heading', () => {
  const rows = [
    ...GALLERY_ITEMS.flatMap((item) => [
      ...itemEffectRows({ item, effects: item.effects }),
      ...itemSlotRows(item),
    ]),
    ...GALLERY_SETS.flatMap((set) => setEffectRows(set)),
    ...GALLERY_SPECIMENS.flatMap((specimen) =>
      'itemSlug' in specimen && specimen.itemSlug
        ? itemSlotRows(galleryItemBySlug(specimen.itemSlug), specimen.socketPicks)
        : [],
    ),
  ]
  const reasons = new Set<string>()
  for (const row of rows) {
    const card = effectRowCard(row)
    if (row.headingKind === 'tier' || row.headingKind === 'sockets')
      expect(card, row.key).toBeNull()
    else if (row.socket && 'cardless' in row.socket.card) {
      expect(card, row.key).toEqual({ cardless: row.socket.isEmpty ? 'emptySlot' : 'fixedOption' })
      if (card && 'cardless' in card) reasons.add(card.cardless)
    } else expect(card, row.key).toHaveProperty('kind')
  }
  expect(reasons).toEqual(new Set(['emptySlot', 'fixedOption']))
})

it('opens the augment card for an augment pick and effect cards for option lines only', () => {
  const queryClient = new QueryClient()
  function rowCard(row: EffectRow): ReturnType<typeof nameHoverCard> {
    const card = effectRowCard(row)
    return card && nameHoverCard(queryClient, card)
  }
  const item = capturedItems[1]
  const augment = toAugmentSummary(apiFixture(setAugmentsResponse).augments[0] as ApiAugment)
  const socket = itemSlots(item).find((socket) => augment.slots.includes(socket.label))!
  const key = `socket-${socket.sortOrder}`
  const rows = itemSlotRows(item, new Map([[key, { kind: 'augment', augment, recipePosition: 0 }]]))
  expect(rowCard(rows.find((row) => row.key === key)!)?.kind).toBe('augment')
  for (const row of itemSlotRows(item)) expect(rowCard(row)).toBeNull()
  const optionItem = capturedItems[2]
  for (const socket of itemSlots(optionItem)) {
    for (const [position, option] of socket.options.entries()) {
      const rows = itemSlotRows(
        optionItem,
        new Map([
          [`socket-${socket.sortOrder}`, { kind: 'option', position, option, recipePosition: 0 }],
        ]),
      )
      for (const row of rows)
        expect(rowCard(row)?.kind ?? null).toBe(row.effect ? 'enchantment' : null)
    }
  }
})
it('preserves socket and multi-line choice order when a ledger column is sorted', async () => {
  const item = capturedItems[2]
  const socket = itemSlots(item).find((socket) =>
    socket.options.some((option) => option.effects.length > 1),
  )!
  const position = socket.options.findIndex((option) => option.effects.length > 1)
  const option = socket.options[position]
  const { container } = render(
    <ItemDetailCard
      item={item}
      socketPicks={{
        kind: 'readonly',
        picks: new Map([
          [`socket-${socket.sortOrder}`, { kind: 'option', position, option, recipePosition: 0 }],
        ]),
      }}
    />,
  )
  const keys = (): (string | null)[] =>
    Array.from(container.querySelectorAll('[data-row-key^="socket-"]'), (row) =>
      row.getAttribute('data-row-key'),
    )
  const originalKeys = keys()
  expect(originalKeys).toHaveLength(itemSlots(item).length + option.effects.length)
  for (const header of within(container).getAllByRole('columnheader')) {
    await userEvent.click(header)
    expect(keys()).toEqual(originalKeys)
    await userEvent.click(header)
    expect(keys()).toEqual(originalKeys)
  }
})
