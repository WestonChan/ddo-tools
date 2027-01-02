import {
  SourceDetailCard,
  SourceHoverCard,
  ItemDetailCard,
  ItemHoverCard,
} from '../components/detail/ResourceCard'
import {
  itemSlots,
  type Effect,
  type AugmentDetail,
  type Item,
  type ItemSourceKind,
} from '../queries/items'
import { describe, it, expect, vi, afterEach, beforeEach, type MockInstance } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react'
import { HoverCardProvider, ROW_CARD_OPEN_DELAY_MS } from '../../../components'
import { cardNameIn } from '../../../test/cardNameIn'
import { matchingFacts } from '../../../test/matchingFacts'
import { render as renderWithQueryClient } from '../../../test/renderWithQueryClient'
import {
  API_COST_LINE_KINDS,
  API_NETWORK_ERROR,
  ApiError,
  type ApiEffectDetail,
  type Slug,
} from '../../../lib/api'
import { RECIPE_ROW_PARTS } from '../components/detail/recipeRowParts'
import { slotName } from '../components/detail/slotName'
import { recipeHeading } from '../components/detail/recipeHeading'
import { COST_LINE_TARGETS } from '../components/detail/costLineTargets'
import {
  ITEM_DEFINITION_STATES,
  itemDefinitionStatus,
} from '../components/detail/itemDefinitionStatus'
import { countLabel } from '../components/detail/countLabel'
import { CARD_SECTIONS } from '../components/detail/cardSections'

import type { QuestDetail } from '../queries/quests'
import type { SourceDetail } from '../queries/sources'
import type { NoteKind } from '../queries/notes'
import {
  effectDetailQueryOptions,
  augmentDetailQueryOptions,
  itemDetailQueryOptions,
  questDetailQueryOptions,
  setDetailQueryOptions,
  sourceDetailQueryOptions,
  prefetchItemCard,
  prefetchEffect,
} from '../queries/useItems'
import { COMPONENT_GALLERY_SECTIONS } from './componentGallerySections'
import { ComponentGalleryView, GallerySections, ItemSpecimen } from './ComponentGalleryView'
import {
  GALLERY_AUGMENTS,
  GALLERY_AUGMENT_DETAILS,
  GALLERY_CHOICE_SHAPES_ITEM,
  GALLERY_ITEMS,
  GALLERY_SETS,
  galleryItemBySlug,
  gallerySlug,
} from './galleryItems'
import { seedGalleryQueries } from './gallerySeed'
import { GALLERY_FACTS_ROWS } from './galleryFacts'
import { GALLERY_FOLD_SPECIMENS } from './galleryFolds'
import { GalleryQueryClient } from './GalleryQueryClient'
import { GALLERY_SPECIMENS, type GalleryItemSpecimen } from './gallerySpecimens'
import { StrictMode } from 'react'
import { filterOptionCard } from '../components/filterOptionCards'
import { ITEM_LIST_FILTERS, EMPTY_ITEM_FILTERS, declaredItemFilters } from '../queries/itemList'
import { EMPTY_SOCKET_PICKS } from '../components/detail/socketPicks'
import { seedGalleryFilterVocabularies } from './galleryFilters'
import { itemSlotRows } from '../components/detail/effectRows'
import { socketTypesQueryOptions } from '../queries/itemFilterVocabularies'
import { socketChoicesQueryOptions } from '../queries/useSocketChoices'
import type { SocketChoice } from '../queries/socketChoices'
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../../../hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../hooks')>()),
  useSectionScrollSpy: vi.fn(),
}))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
it.each(['Colour socket', 'Dinosaur Bone mirror slot'])(
  'answers arbitrary searches in %s from the gallery',
  async (title) => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 500 }))
    const specimen = GALLERY_SPECIMENS.find(
      (entry): entry is GalleryItemSpecimen => entry.title === title && 'itemSlug' in entry,
    )!
    const client = new GalleryQueryClient()
    seedGalleryQueries(client)
    const { container } = render(
      <QueryClientProvider client={client}>
        <HoverCardProvider>
          <ItemSpecimen specimen={specimen} />
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    fireEvent.click(container.querySelector('.detail-card--pane [data-row-key^="socket-"]')!)
    const search = await screen.findByRole('searchbox')
    const picker = search.closest<HTMLElement>('.resources-socket-picker')!
    const headings = (): string[] =>
      [...picker.querySelectorAll('.resources-choice-heading')].map((name) => name.textContent!)
    const names = headings()
    const selected = picker.querySelector(
      '[aria-pressed=true] .resources-choice-heading',
    )?.textContent
    expect(names.length).toBeGreaterThan(0)
    for (const query of ['Defense', names[0].slice(0, 4).toUpperCase(), 'no seeded choice 3491']) {
      fireEvent.change(search, { target: { value: query } })
      const expected = names.filter((name) => name.toLowerCase().includes(query.toLowerCase()))
      const status = expected.length ? undefined : 'Nothing matches that filter.'
      if (selected && !expected.includes(selected)) expected.unshift(selected)
      await waitFor(
        () => {
          expect(picker.querySelector('[role="status"]')?.textContent).toBe(status)
          expect(headings()).toEqual(expected)
        },
        { container: picker, timeout: 3500 },
      )
      expect(fetchSpy).not.toHaveBeenCalled()
    }
  },
)
const EVERY_ITEM_SOURCE_KIND: Record<ItemSourceKind, true> = {
  adventurePack: true,
  craftingSystem: true,
  challengePack: true,
  vendor: true,
  event: true,
  starter: true,
}
it.each([
  'Colour socket',
  'Filled colorless socket',
  'Dinosaur Bone mirror slot',
  'Vaults fixed option',
  'Several-line choice',
  'Choice granting a socket',
  'Legacy crafting row',
  'Prismatic Cloak random effect',
  'Crafting pick with a cost',
  'Crafting pick with a stated reason',
  'Picked matching choice',
])('exhibits %s with an item and the same rows in both cards', (title) => {
  const specimen = GALLERY_SPECIMENS.find((specimen) => specimen.title === title)
  expect(specimen).toBeDefined()
  expect(specimen).toHaveProperty('itemSlug')
  const itemSpecimen = specimen as GalleryItemSpecimen
  expect(galleryItemBySlug(itemSpecimen.itemSlug!)).toBeDefined()
  const client = new QueryClient()
  seedGalleryQueries(client)
  const { container: article } = render(
    <QueryClientProvider client={client}>
      <HoverCardProvider>
        <ItemSpecimen specimen={itemSpecimen} />
      </HoverCardProvider>
    </QueryClientProvider>,
  )
  const rows = (variant: string): (string | null)[] =>
    [...article.querySelectorAll(`.detail-card--${variant} [data-row-key^="socket-"]`)].map(
      (row) => row.textContent,
    )
  expect(rows('pane').length).toBeGreaterThan(0)
  expect(rows('pane')).toEqual(rows('hover'))
})
it('seeds every own and granted slot picker without an API request', async () => {
  const client = new GalleryQueryClient()
  seedGalleryQueries(client)
  let count = 0
  for (const specimen of GALLERY_SPECIMENS) {
    if (!('itemSlug' in specimen) || !specimen.itemSlug) continue
    const rows = itemSlotRows(galleryItemBySlug(specimen.itemSlug), specimen.socketPicks)
    for (const row of rows) {
      if (!row.socket?.choiceAddress) continue
      count++
      for (const query of ['', 'Gem', 'Defense', 'no seed 3491']) {
        const choices = await client.fetchQuery(
          socketChoicesQueryOptions(row.socket.choiceAddress, query, specimen.matchParameters),
        )
        expect(choices, `${specimen.title}: ${row.key}: ${query}`).toBeDefined()
        for (const choice of choices!) {
          expect(choice.kind).toBe(row.socket.choiceAddress.kind)
          if (choice.kind === 'augment')
            expect(choice.augment.slots).toContain(row.socket.definition.label)
        }
      }
    }
  }
  expect(count).toBeGreaterThan(0)
})
it('seeds the same evidence for a matching slot and its first picker choice', () => {
  const client = new QueryClient()
  seedGalleryQueries(client)
  let count = 0
  for (const specimen of GALLERY_SPECIMENS) {
    if (!('itemSlug' in specimen) || !specimen.itemSlug || !specimen.itemMatch) continue
    const matches = [
      ...specimen.itemMatch.augmentSockets,
      ...specimen.itemMatch.craftingSlots,
      ...specimen.itemMatch.randomEffects,
    ]
    const rows = itemSlotRows(galleryItemBySlug(specimen.itemSlug), specimen.socketPicks)
    for (const match of matches) {
      const row = rows.find((row) => row.key === `socket-${match.sortOrder}`)!
      const choices = client.getQueryData<SocketChoice[]>(
        socketChoicesQueryOptions(row.socket!.choiceAddress, '', specimen.matchParameters)
          .queryKey!,
      )!
      const first = match.first
      if (first.kind === 'option')
        expect(row.socket!.choiceAddress).toMatchObject({
          kind: 'option',
          optionSetSlug: first.optionSetSlug,
        })
      const choice = choices.find((choice) =>
        choice.kind === 'augment'
          ? first.kind === 'augment' && first.slug === choice.augment.slug
          : first.kind === 'option' && first.position === choice.position,
      )!
      expect(choice).toBeDefined()
      expect(
        choice.kind === 'augment' ? choice.augment.matched : choice.option.matched,
        specimen.title,
      ).toEqual(first.matched)
      count++
    }
  }
  expect(count).toBeGreaterThan(0)
})
it('seeds colour and crafting augments, fixed choices, multi-line choices and granted sockets', () => {
  const picks = GALLERY_SPECIMENS.flatMap((specimen) =>
    'itemSlug' in specimen && specimen.itemSlug
      ? [...(specimen.socketPicks ?? EMPTY_SOCKET_PICKS)].map(([key, pick]) => ({
          pick,
          itemSlug: specimen.itemSlug,
          socket: itemSlots(galleryItemBySlug(specimen.itemSlug!)).find(
            (socket) => key === `socket-${socket.sortOrder}`,
          )!,
        }))
      : [],
  )
  const branches = {
    colour: picks.some(
      ({ pick, socket }) => socket.kind === 'augment_socket' && pick.kind === 'augment',
    ),
    craftingSetBonus: picks.some(
      ({ pick, socket }) =>
        socket.kind === 'crafting_slot' &&
        pick.kind === 'augment' &&
        pick.augment.sets.length > 0 &&
        !pick.augment.effects.length,
    ),
    fixedSet: picks.some(
      ({ pick, socket }) =>
        socket.optionSetSlug && pick.kind === 'option' && pick.option.effects.length === 1,
    ),
    multipleLines: picks.some(
      ({ pick }) => pick.kind === 'option' && pick.option.effects.length > 1,
    ),
    'a choice name of 96 characters or more': picks.some(
      ({ pick, itemSlug }) =>
        itemSlug === GALLERY_CHOICE_SHAPES_ITEM.slug &&
        (pick.kind === 'option' ? pick.option : pick.augment).name.length >= 96,
    ),
    grantedSocket: picks.some(
      ({ pick }) => pick.kind === 'option' && pick.option.grantedSockets.length > 0,
    ),
  }
  for (const [branch, isSeeded] of Object.entries(branches)) expect(isSeeded, branch).toBe(true)
})
it.each(
  GALLERY_SPECIMENS.filter(
    (specimen): specimen is GalleryItemSpecimen =>
      specimen.section === 'augments' && 'itemSlug' in specimen,
  ).flatMap((specimen) => ['pane', 'hover'].map((variant) => ({ specimen, variant }))),
)(
  '$specimen.title has matching rows and opens declared cards in $variant',
  async ({ specimen, variant }) => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const client = new QueryClient()
    seedGalleryQueries(client)
    const { container } = render(
      <QueryClientProvider client={client}>
        <HoverCardProvider>
          <ItemSpecimen specimen={specimen} />
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    const article = container
    const paneRows = [
      ...article.querySelectorAll<HTMLElement>('.detail-card--pane [data-row-key^="socket-"]'),
    ]
    const hoverRows = [
      ...article.querySelectorAll<HTMLElement>('.detail-card--hover [data-row-key^="socket-"]'),
    ]
    const cells = (rows: HTMLElement[]): unknown[] =>
      rows.map((row) => ({
        key: row.dataset.rowKey,
        cells: [...row.querySelectorAll('.ledger-cell')].map((cell) => cell.textContent),
        mark: row.querySelector('.ledger-start-gutter')?.innerHTML,
        endText: row.querySelector('.ledger-end-gutter')?.textContent,
      }))
    expect(cells(hoverRows), specimen.title).toEqual(cells(paneRows))
    for (const row of hoverRows)
      expect(
        row.querySelectorAll('.ledger-end-gutter button, .ledger-end-gutter .fold-arrow'),
      ).toHaveLength(0)
    for (const row of paneRows) {
      const doesOpen = row.hasAttribute('aria-expanded')
      expect(row.querySelectorAll('.ledger-end-gutter .fold-arrow')).toHaveLength(Number(doesOpen))
      expect(row.querySelectorAll('.ledger-end-gutter button')).toHaveLength(
        Number(doesOpen && Boolean(specimen.socketPicks?.has(row.dataset.rowKey!))),
      )
    }
    expect(paneRows.length).toBeGreaterThanOrEqual(
      itemSlots(galleryItemBySlug(specimen.itemSlug!)).length,
    )
    const targets = new Map<
      string,
      {
        kind: string
        name: string
      }
    >()
    for (const [key, pick] of specimen.socketPicks ?? EMPTY_SOCKET_PICKS) {
      const choice = pick.kind === 'augment' ? pick.augment : pick.option
      if (pick.kind === 'augment') targets.set(key, { kind: 'augment', name: choice.name })
      for (const [position, effect] of choice.effects.entries())
        targets.set(`${key}/effect-${position}`, { kind: 'enchantment', name: effect.name })
      for (const [position, set] of choice.sets.entries())
        targets.set(`${key}/set-${position}`, { kind: 'set', name: set.name })
    }
    vi.useFakeTimers()
    for (const rows of [variant === 'pane' ? paneRows : hoverRows])
      for (const row of rows) {
        const target = targets.get(row.dataset.rowKey!)
        expect(row.getAttribute('data-hover-card-kind')).toBe(target?.kind ?? null)
        const names = row.querySelectorAll('.resources-hover-anchor')
        const doesRowAct = row.classList.contains('ledger-row--actionable')
        expect(names).toHaveLength(target && !doesRowAct ? 1 : 0)
        const anchor = names[0] ?? row
        fireEvent.mouseEnter(anchor)
        await act(() => vi.advanceTimersByTimeAsync(ROW_CARD_OPEN_DELAY_MS))
        if (target) {
          const card = screen.getByRole('dialog')
          expect(card).toHaveAttribute('data-kind', target.kind)
          expect(card.querySelector('.detail-card__name')).toHaveTextContent(target.name)
        } else expect(screen.queryByRole('dialog')).toBeNull()
        fireEvent.mouseLeave(anchor, { relatedTarget: document.body })
        expect(screen.queryByRole('dialog')).toBeNull()
      }
    expect(fetchSpy).not.toHaveBeenCalled()
    client.clear()
  },
)
describe('gallery specimens', () => {
  it('retries the failed set query from either card without fetching', async () => {
    const specimen = GALLERY_SPECIMENS.find(
      (specimen) => specimen.title === 'Set failed to load',
    ) as GalleryItemSpecimen
    const client = new GalleryQueryClient()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('unseeded'))
    const { container } = render(
      <QueryClientProvider client={client}>
        <ItemSpecimen specimen={specimen} />
      </QueryClientProvider>,
    )
    const retries = await screen.findAllByRole('button', { name: 'Retry' })
    expect(retries).toHaveLength(2)
    const failed = client
      .getQueryCache()
      .findAll({ predicate: (query) => query.state.status === 'error' })
    expect(failed).toHaveLength(1)
    const [query] = failed
    expect(query.state.error).toBeInstanceOf(ApiError)
    for (const retry of retries) {
      const count = query.state.errorUpdateCount
      fireEvent.click(retry)
      await waitFor(() => expect(query.state.errorUpdateCount).toBe(count + 1))
    }
    expect(container.querySelector('.resources-set-heading')).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
  it('marks words on a picked set bonus in pane and hover', async () => {
    const { container } = renderWithQueryClient(
      <GallerySections
        sections={COMPONENT_GALLERY_SECTIONS.filter((section) => section.id === 'augments')}
      />,
    )
    const article = within(container)
      .getByRole('heading', { name: 'Picked choice matching Bonuses and Set' })
      .closest('article')!
    for (const variant of ['pane', 'hover']) {
      const card = article.querySelector<HTMLElement>(`.detail-card--${variant}`)!
      await waitFor(() =>
        expect(card.querySelector('[data-row-key="socket-1/set-0"] mark')).toBeVisible(),
      )
    }
  })
  it('resets a seeded preview in both figures without fetching', () => {
    const specimen = GALLERY_SPECIMENS.find(
      (specimen) => specimen.title === 'Filled socket choices',
    ) as GalleryItemSpecimen
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const { container } = render(
      <QueryClientProvider client={new GalleryQueryClient()}>
        <ItemSpecimen specimen={specimen} />
      </QueryClientProvider>,
    )
    expect(container.querySelectorAll('.resources-set-heading')).toHaveLength(2)
    const pane = container.querySelector<HTMLElement>('.detail-card--pane')!
    expect(
      pane.querySelectorAll('.resources-socket-name:not(.resources-socket-name--empty)').length,
    ).toBeGreaterThan(0)
    fireEvent.click(within(pane).getByRole('button', { name: 'Reset' }))
    expect(container.querySelector('.resources-set-heading')).toBeNull()
    for (const variant of ['pane', 'hover'])
      expect(
        container.querySelector(
          `.detail-card--${variant} .resources-socket-name:not(.resources-socket-name--empty)`,
        ),
      ).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
  it('keeps the hidden bonus beside its link on both cards', () => {
    const { container } = renderWithQueryClient(
      <GallerySections
        sections={COMPONENT_GALLERY_SECTIONS.filter((section) => section.id === 'enchantments')}
      />,
    )
    const article = within(container)
      .getByRole('heading', { name: 'Bonuses filter active' })
      .closest('article')!
    const cards = article.querySelectorAll('.detail-card')
    expect(cards).toHaveLength(2)
    for (const card of cards) {
      const fold = card.querySelector('.fold__control')
      if (fold) fireEvent.click(fold)
      const cell = card.querySelector('[data-row-key$="-grouped-5"] .resources-effect-name')
      expect(cell).toHaveTextContent('Spell Power: Cold Spell Power')
      expect(cell?.querySelector('.resources-hover-anchor')).toHaveTextContent(/^Spell Power$/)
      expect([...cell!.querySelectorAll('mark')].map((mark) => mark.textContent)).toContain('Cold')
    }
  })
  it('shows the search and filter together on both gallery cards', () => {
    const { container } = renderWithQueryClient(
      <HoverCardProvider>
        <GallerySections
          sections={COMPONENT_GALLERY_SECTIONS.filter((section) => section.id === 'enchantments')}
        />
      </HoverCardProvider>,
    )
    const article = [...container.querySelectorAll('article')].find(
      (article) => article.querySelector('h3')?.textContent === 'Search and Bonuses together',
    )
    expect(article).toBeDefined()
    for (const variant of ['pane', 'hover']) {
      const card = article!.querySelector(`.detail-card--${variant}`)!
      expect(card.querySelector('.resources-note-marker mark')).toBeInTheDocument()
      expect(card.querySelector('.detail-card__name mark')).toBeInTheDocument()
      expect(card.querySelector('.resources-item-source-title mark')).toBeInTheDocument()
    }
  })
  it('exhibits bonus, set and color socket matches with marked choice names', () => {
    const { container } = renderWithQueryClient(
      <HoverCardProvider>
        <GallerySections
          sections={COMPONENT_GALLERY_SECTIONS.filter((section) => section.id === 'augments')}
        />
      </HoverCardProvider>,
    )
    for (const title of [
      'Sockets matching Bonuses',
      'Sockets matching Set',
      'Color socket matching enabled',
      'Color socket matching disabled',
    ]) {
      const article = [...container.querySelectorAll('article')].find(
        (article) => article.querySelector('h3')?.textContent === title,
      )
      expect(article, title).toBeDefined()
      for (const variant of ['pane', 'hover']) {
        const card = article!.querySelector(`.detail-card--${variant}`)!
        expect(!!card.querySelector('.resources-socket-description mark')).toBe(
          !title.endsWith('disabled'),
        )
      }
    }
  })
  it('seeds linked names with and without descenders in an item price and a recipe', () => {
    const client = new QueryClient()
    seedGalleryQueries(client)
    const source = client.getQueryData<SourceDetail>(
      sourceDetailQueryOptions('craftingSystem', gallerySlug('gallery-forge')).queryKey,
    )!
    for (const lists of [
      GALLERY_ITEMS.flatMap((item) => item.sourcesBeyondQuests.map((source) => source.price)),
      source.recipes.map((recipe) => recipe.costLines),
    ]) {
      expect(
        lists.some((lines) =>
          [true, false].every((hasDescender) =>
            lines.some(
              (line) =>
                COST_LINE_TARGETS[line.kind] !== null && /[gjpqy]/.test(line.name) === hasDescender,
            ),
          ),
        ),
      ).toBe(true)
    }
    client.clear()
  })
  it('shows plain and mixed prices and a recipe with one- through four-digit quantities', () => {
    const client = new QueryClient()
    seedGalleryQueries(client)
    const prices = GALLERY_SPECIMENS.flatMap((specimen) =>
      specimen.section === 'sources' && specimen.itemSlug
        ? galleryItemBySlug(specimen.itemSlug).sourcesBeyondQuests.map((source) => source.price)
        : [],
    )
    expect(
      prices.some(
        (price) => price.length > 0 && price.every((line) => COST_LINE_TARGETS[line.kind] === null),
      ),
    ).toBe(true)
    const mixedPrice = prices.find((price) =>
      [1, 10, 400, 2500].every((quantity) => price.some((line) => line.quantity === quantity)),
    )
    expect(mixedPrice).toBeDefined()
    expect(mixedPrice?.some((line) => COST_LINE_TARGETS[line.kind] === null)).toBe(true)
    expect(mixedPrice?.some((line) => COST_LINE_TARGETS[line.kind] !== null)).toBe(true)
    const source = client.getQueryData<SourceDetail>(
      sourceDetailQueryOptions('craftingSystem', gallerySlug('gallery-forge')).queryKey,
    )!
    expect(
      source.recipes.some((recipe) =>
        [1, 10, 400, 2500].every((quantity) =>
          recipe.costLines.some((line) => line.quantity === quantity),
        ),
      ),
    ).toBe(true)
    client.clear()
  })
  it('seeds every recipe heading, output and cost variant and every cost line kind', () => {
    const client = new QueryClient()
    seedGalleryQueries(client)
    const source = client.getQueryData<SourceDetail>(
      sourceDetailQueryOptions('craftingSystem', gallerySlug('gallery-forge')).queryKey,
    )!
    expect
      .soft([...new Set(source.recipes.map((recipe) => recipeHeading(recipe).shape))].sort())
      .toEqual([...RECIPE_ROW_PARTS.heading.variants].sort())
    const makes = new Set(
      source.recipes.flatMap((recipe) => {
        const outputs = recipe.outputs.filter((output) => output.kind !== 'socket')
        const outputCount = outputs.reduce(
          (count, output) => count + (output.kind === 'setOption' ? output.choiceNames.length : 1),
          0,
        )
        const foldedVariants = outputCount > 3 ? ['folded'] : []
        return outputs.length
          ? [
              ...foldedVariants,
              ...outputs.map((output) =>
                output.kind === 'setOption' && output.item === null
                  ? output.doesVaryByItem
                    ? 'varyingSetOption'
                    : 'sharedSetOption'
                  : output.kind,
              ),
            ]
          : ['none']
      }),
    )
    const costs = new Set(
      source.recipes.flatMap((recipe) => [
        ...(recipe.consumedOutputs ? ['consumedOutputs'] : []),
        recipe.costLines.length ? 'lines' : 'none',
      ]),
    )
    const kinds = new Set(
      [
        ...source.recipes.flatMap((recipe) => recipe.costLines),
        ...GALLERY_ITEMS.flatMap((item) =>
          item.sourcesBeyondQuests.flatMap((source) => source.price),
        ),
      ].map((line) => line.kind),
    )
    expect.soft([...makes].sort()).toEqual([...RECIPE_ROW_PARTS.makes.variants].sort())
    const adds = new Set(
      source.recipes.flatMap((recipe) => {
        const sockets = recipe.outputs.filter((output) => output.kind === 'socket')
        return sockets.length
          ? sockets.map(({ socket }) =>
              socket.kind === 'augment_socket' ? 'augmentSlot' : 'craftingSlot',
            )
          : ['none']
      }),
    )
    expect.soft([...adds].sort()).toEqual([...RECIPE_ROW_PARTS.adds.variants].sort())
    expect
      .soft(
        source.recipes.some(
          (recipe) =>
            recipe.outputs.some((output) => output.kind === 'socket') &&
            recipe.outputs.some((output) => output.kind !== 'socket'),
        ),
      )
      .toBe(true)
    expect
      .soft(
        source.recipes.some(
          (recipe) => recipe.outputs.filter((output) => output.kind === 'socket').length > 1,
        ),
      )
      .toBe(true)
    expect.soft([...costs].sort()).toEqual([...RECIPE_ROW_PARTS.costs.variants].sort())
    expect.soft([...kinds].sort()).toEqual([...API_COST_LINE_KINDS].sort())
    expect
      .soft(
        source.itemRules.some(
          (rule) => rule.alternatives.length === 1 && rule.alternatives[0].conditions.length === 1,
        ),
      )
      .toBe(true)
    expect.soft(source.itemRules.some((rule) => rule.alternatives.length > 1)).toBe(true)
    expect
      .soft(
        source.itemRules.some(
          (rule) =>
            rule.requirement === null &&
            rule.alternatives.some((alternative) => alternative.conditions.length === 0),
        ),
      )
      .toBe(true)
    client.clear()
  })
  it('resolves every seeded price and recipe line through its owner without fetching', () => {
    const client = new QueryClient()
    seedGalleryQueries(client)
    let definitionLines = 0
    const references = [
      ...GALLERY_ITEMS.flatMap((item) =>
        item.sourcesBeyondQuests.flatMap((reference) =>
          reference.kind === 'vendor' || reference.kind === 'craftingSystem'
            ? [
                {
                  kind: reference.kind,
                  slug: reference.slug!,
                  price: [
                    ...reference.price,
                    ...reference.recipes.flatMap((recipe) => [...recipe.costLines]),
                  ],
                },
              ]
            : [],
        ),
      ),
      ...GALLERY_SPECIMENS.flatMap((specimen) =>
        specimen.section === 'source-cards'
          ? [
              {
                ...specimen.source,
                price: [],
              },
            ]
          : [],
      ),
    ]
    for (const [, vendor] of client.getQueriesData<SourceDetail>({
      queryKey: ['sources', 'vendor'],
    })) {
      references.push({ kind: 'vendor', slug: vendor!.slug, price: [] })
    }
    for (const reference of references) {
      const owner = client.getQueryData<SourceDetail>(
        sourceDetailQueryOptions(reference.kind, reference.slug!).queryKey,
      )!
      expect(owner).toBeDefined()
      const lines = [
        ...reference.price,
        ...owner.items.flatMap((item) => item.price),
        ...owner.augments.flatMap((augment) => augment.price),
        ...owner.recipes.flatMap((recipe) => recipe.costLines),
      ]
      for (const line of lines) {
        if (line.kind === 'item') {
          expect(
            client.getQueryData(itemDetailQueryOptions(line.slug).queryKey),
            line.name,
          ).toBeDefined()
        } else if (line.kind === 'item_list' || line.kind === 'item_rule') {
          definitionLines++
          const definition = (line.kind === 'item_list' ? owner.itemLists : owner.itemRules).find(
            (definition) => definition.slug === line.slug,
          )
          expect.soft(definition, `${owner.name}: ${line.name}`).toBeDefined()
        }
      }
      for (const list of owner.itemLists)
        for (const member of list.items)
          expect(
            client.getQueryData(itemDetailQueryOptions(member.slug).queryKey),
            member.name,
          ).toBeDefined()
    }
    expect(definitionLines).toBeGreaterThan(0)
    client.clear()
  })
  it('exhibits source cards and every seeded recipe in both card variants', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const client = new GalleryQueryClient()
    const { container } = render(
      <QueryClientProvider client={client}>
        <HoverCardProvider>
          <ComponentGalleryView />
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    const specimens = [...container.querySelectorAll('.component-gallery__specimen')]
    for (const [title, kind, slug] of [
      ['Vendor accepted items', 'vendor', 'gallery-merchant'],
      ['Recipe outputs and costs', 'craftingSystem', 'gallery-forge'],
    ] as const) {
      const specimen = specimens.find(
        (specimen) => specimen.querySelector('h3')?.textContent === title,
      )
      expect(specimen, title).toBeDefined()
      const source = client.getQueryData<SourceDetail>(
        sourceDetailQueryOptions(kind, gallerySlug(slug)).queryKey,
      )!
      for (const variant of ['pane', 'hover']) {
        const card = specimen!.querySelector(`.detail-card--${variant}`)!
        expect(card.querySelector('.detail-card__name')).toHaveTextContent(source.name)
        const moreRecipes = card.querySelector(
          '[data-section-key="recipes"] > .fold__line .fold__control',
        )
        if (moreRecipes) fireEvent.click(moreRecipes)
        expect(
          [...card.querySelectorAll('.resources-recipe-row__name')].map((row) => row.textContent),
        ).toEqual(source.recipes.map((recipe) => recipe.name))
        expect(
          [...card.querySelectorAll('.resources-recipe-row__adds')].map((row) => row.textContent),
        ).toEqual(
          source.recipes.flatMap((recipe) => {
            const sockets = recipe.outputs.filter((output) => output.kind === 'socket')
            return sockets.length
              ? [
                  `Adds ${sockets
                    .map(
                      ({ socket }) =>
                        `a ${slotName(socket)}${socket.kind === 'augment_socket' ? '' : ' socket'}`,
                    )
                    .join(', ')}`,
                ]
              : []
          }),
        )
        expect(
          [...card.querySelectorAll('[data-section-key="recipes"] .cost-line')].map(
            (line) => line.textContent,
          ),
        ).toEqual(
          source.recipes.flatMap((recipe) => [
            ...recipe.costLines.map((line) => `${line.quantity} × ${line.name}`),
            ...(recipe.consumedOutputs
              ? [`${recipe.consumedOutputs} × items this system makes`]
              : []),
          ]),
        )
        if (kind === 'vendor') {
          const section = card.querySelector('[data-section-key="accepted-items"]')!
          for (const target of new Set(Object.values(COST_LINE_TARGETS))) {
            if (target === null || target === 'item') continue
            const definitions = target === 'itemList' ? source.itemLists : source.itemRules
            expect(definitions.length, target).toBeGreaterThan(0)
            for (const definition of definitions) {
              const anchor = within(section as HTMLElement).getByText(definition.name, {
                exact: true,
              })
              expect(anchor).toHaveClass('resources-hover-anchor')
              expect(anchor.closest('.resources-hover-row')).toHaveTextContent(
                `${definition.name}${countLabel('items' in definition ? definition.items.length : definition.itemCount, 'item')}`,
              )
            }
          }
        }
      }
    }
    expect(fetchSpy).not.toHaveBeenCalled()
    client.clear()
  })
  it.each([
    ['crafted-one-line', 1, false],
    ['crafted-folded', 1, false],
    ['crafted-merged', 1, true],
    ['crafted-alternatives', 2, false],
    ['crafted-reason', 0, false],
    ['crafted-consumed', 1, false],
  ] as const)('exhibits %s in both source row variants', (slug, listCount, areCostsMerged) => {
    const item = galleryItemBySlug(gallerySlug(slug))
    expect(
      GALLERY_SPECIMENS.some(
        (specimen) => specimen.section === 'sources' && specimen.itemSlug === item.slug,
      ),
    ).toBe(true)
    const source = item.sourcesBeyondQuests[0]
    const recipes = areCostsMerged ? source.recipes.slice(0, 1) : source.recipes
    const expected = recipes.flatMap((recipe) => [
      ...recipe.costLines.map((line) => `${line.quantity} × ${line.name}`),
      ...(recipe.consumedOutputs ? [`${recipe.consumedOutputs} × items this system makes`] : []),
    ])
    for (const Card of [ItemDetailCard, ItemHoverCard]) {
      const { container, unmount } = renderWithQueryClient(<Card item={item} />)
      const toggles = container.querySelectorAll(
        '.resources-item-source-row > .fold__line .fold__control',
      )
      expect(toggles).toHaveLength(
        recipes.filter(
          (recipe) => recipe.costLines.length + Number(Boolean(recipe.consumedOutputs)) > 2,
        ).length,
      )
      for (const toggle of toggles) fireEvent.click(toggle)
      expect(container.querySelectorAll('.cost-line-list')).toHaveLength(listCount)
      expect([...container.querySelectorAll('.cost-line')].map((line) => line.textContent)).toEqual(
        expected,
      )
      if (source.noRecipeReason)
        expect(container.querySelector('.resources-item-source-price')).toHaveTextContent(
          source.noRecipeReason,
        )
      expect(container.querySelectorAll('.resources-item-source-row')).toHaveLength(
        Math.max(listCount, 1),
      )
      expect(container.querySelector('.resources-item-source-cost-alternative')).toBeNull()
      unmount()
    }
  })
  it('exhibits a folded three-line price in both item card variants', () => {
    const item = galleryItemBySlug(gallerySlug('three-line-price'))
    expect(
      GALLERY_SPECIMENS.some(
        (specimen) => specimen.section === 'sources' && specimen.itemSlug === item.slug,
      ),
    ).toBe(true)
    for (const Card of [ItemDetailCard, ItemHoverCard]) {
      const { container, unmount } = renderWithQueryClient(<Card item={item} />)
      expect(screen.getByRole('button', { name: '3 ingredients Show' })).toHaveAttribute(
        'aria-expanded',
        'false',
      )
      expect(container.querySelector('.cost-line-list')).toBeNull()
      unmount()
    }
  })
  it('shows every seeded vendor price on item and vendor cards in pane and hover', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const item = galleryItemBySlug(gallerySlug('vendor-and-crafted'))
    expect(
      GALLERY_SPECIMENS.some(
        (specimen) => specimen.section === 'sources' && specimen.itemSlug === item.slug,
      ),
    ).toBe(true)
    const vendor = item.sourcesBeyondQuests.find((source) => source.kind === 'vendor')!
    expect
      .soft(vendor.price.some((line) => line.kind === 'item_list' && line.quantity === 2))
      .toBe(true)
    const queryClient = new QueryClient()
    seedGalleryQueries(queryClient)
    const source = queryClient.getQueryData<SourceDetail>(
      sourceDetailQueryOptions('vendor', vendor.slug!).queryKey,
    )!
    for (const { card, prices } of [
      { card: <ItemDetailCard item={item} />, prices: vendor.price },
      { card: <ItemHoverCard item={item} />, prices: vendor.price },
      {
        card: <SourceDetailCard source={source} />,
        prices: source.items.flatMap((item) => item.price),
      },
      {
        card: <SourceHoverCard source={source} />,
        prices: source.items.flatMap((item) => item.price),
      },
    ]) {
      const { container, unmount } = render(
        <QueryClientProvider client={queryClient}>
          <HoverCardProvider>{card}</HoverCardProvider>
        </QueryClientProvider>,
      )
      for (const toggle of container.querySelectorAll(
        '.resources-item-source-row > .fold__line .fold__control',
      ))
        fireEvent.click(toggle)
      expect
        .soft(Array.from(container.querySelectorAll('.cost-line'), (line) => line.textContent))
        .toEqual(prices.map((line) => `${line.quantity} × ${line.name}`))
      unmount()
    }
    expect(fetchSpy).not.toHaveBeenCalled()
    queryClient.clear()
  })
  it('makes augment entity and line notes and set tier notes reachable from named specimens', () => {
    const augment = GALLERY_AUGMENTS.find(
      (augment) =>
        augment.notes.length > 0 && augment.effects.some((effect) => effect.notes.length > 0),
    )
    expect(augment).toBeDefined()
    expect(
      GALLERY_SPECIMENS.some(
        (specimen) =>
          specimen.section === 'augments' &&
          specimen.itemSlug !== null &&
          [...(specimen.socketPicks ?? EMPTY_SOCKET_PICKS).values()].some(
            (pick) => pick.kind === 'augment' && pick.augment.slug === augment!.slug,
          ),
      ),
    ).toBe(true)
    const set = GALLERY_SETS.find((set) =>
      set.tiers.some((tier) => tier.effects.some((effect) => effect.notes.length > 0)),
    )
    expect(set).toBeDefined()
    expect(
      GALLERY_SPECIMENS.some(
        (specimen) =>
          specimen.section === 'sets' &&
          specimen.itemSlug !== null &&
          galleryItemBySlug(specimen.itemSlug).sets.some((itemSet) => itemSet.slug === set!.slug),
      ),
    ).toBe(true)
  })
  it('shows every note kind on a line and an entity in named specimens', () => {
    const kinds = { game_bug: true, unverified: true } satisfies Record<NoteKind, true>
    const items = GALLERY_SPECIMENS.flatMap((specimen) =>
      'itemSlug' in specimen && specimen.itemSlug ? [galleryItemBySlug(specimen.itemSlug)] : [],
    )
    expect(
      [...new Set(items.flatMap((item) => item.notes?.map((note) => note.kind) ?? []))].sort(),
    ).toEqual(Object.keys(kinds).sort())
    expect(
      [
        ...new Set(
          items.flatMap((item) =>
            item.effects.flatMap((effect) => effect.notes?.map((note) => note.kind) ?? []),
          ),
        ),
      ].sort(),
    ).toEqual(Object.keys(kinds).sort())
  })
  it('give every section at least one specimen, each naming an existing item', () => {
    for (const section of COMPONENT_GALLERY_SECTIONS)
      expect(
        GALLERY_SPECIMENS.some((specimen) => specimen.section === section.id),
        section.label,
      ).toBe(true)
    for (const specimen of GALLERY_SPECIMENS) {
      if (specimen.section === 'filters') expect(specimen.kind).toBe('item-filters')
      else if (specimen.section === 'facts') expect(specimen.kind).toBe('separated-facts')
      else if (specimen.section === 'references' || specimen.section === 'cards')
        expect(specimen.card.kind).toBeTruthy()
      else if (specimen.section === 'source-cards') expect(specimen.kind).toBe('source-card')
      else if (specimen.section === 'header' && 'kind' in specimen)
        expect(specimen.kind).toBe('card-keys')
      else if ('kind' in specimen)
        expect(
          specimen.section === 'folds'
            ? ['fold', 'scrolled-enchantments']
            : ['item-definition-status'],
        ).toContain(specimen.kind)
      else if (specimen.itemSlug !== null)
        expect(() => galleryItemBySlug(specimen.itemSlug!)).not.toThrow()
    }
  })
  it('show every kind of item source', () => {
    const shownKinds = new Set(
      GALLERY_ITEMS.flatMap((item) =>
        [...item.adventurePackDrops, ...item.sourcesBeyondQuests].map((source) => source.kind),
      ),
    )
    expect([...shownKinds].sort()).toEqual(Object.keys(EVERY_ITEM_SOURCE_KIND).sort())
  })
  it.each(['quest-drops', 'chains-and-sagas', 'vendor-and-crafted'])(
    'renders the same source rows in the pane and hover card for %s',
    (slug) => {
      const item = galleryItemBySlug(gallerySlug(slug))
      const renderedRows = [ItemDetailCard, ItemHoverCard].map((Card) => {
        const { container, unmount } = renderWithQueryClient(
          <HoverCardProvider>
            <Card item={item} />
          </HoverCardProvider>,
        )
        const section = container.querySelector('[data-section-key="sources"]')!
        const more = section.querySelector(':scope > .fold__line .fold__control')
        if (more) fireEvent.click(more)
        const rows = Array.from(section.querySelectorAll('.resources-item-source-row'))
        expect(rows).toHaveLength(
          item.quests.length +
            item.questChains.length +
            item.sagas.length +
            item.adventurePackDrops.length +
            item.sourcesBeyondQuests.length,
        )
        const contents = rows.map((row) => row.innerHTML)
        unmount()
        return contents
      })
      expect(renderedRows[1]).toEqual(renderedRows[0])
    },
  )
  it('show every kind of item stat block', () => {
    const kinds = new Set(
      GALLERY_ITEMS.map((item) =>
        item.armorStats?.shieldBonus != null || item.category === 'Shield'
          ? 'shield'
          : item.weaponStats
            ? 'weapon'
            : item.armorStats
              ? 'armor'
              : 'other',
      ),
    )
    expect([...kinds].sort()).toEqual(['armor', 'other', 'shield', 'weapon'])
  })
})
describe('gallery queries', () => {
  it('hold everything a card or hover card can request, so nothing reaches the API', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const queryClient = new QueryClient()
    seedGalleryQueries(queryClient)
    const isSeeded = (queryKey: readonly unknown[]): boolean =>
      queryClient.getQueryData(queryKey) !== undefined
    const missing: string[] = []
    function require(label: string, queryKey: readonly unknown[]): void {
      if (!isSeeded(queryKey)) missing.push(`${label} ${JSON.stringify(queryKey)}`)
    }
    function requireEffect(label: string, effect: Effect): void {
      require(label, effectDetailQueryOptions(effect.slug).queryKey)
      for (const bonus of effect.bonuses) {
        if (bonus.statSlug) require('stat', effectDetailQueryOptions(bonus.statSlug).queryKey)
        if (bonus.group) require('group', effectDetailQueryOptions(bonus.group.slug).queryKey)
      }
    }
    function requireItem(item: Pick<Item, 'slug'>): void {
      require('item', itemDetailQueryOptions(item.slug).queryKey)
    }
    seedGalleryFilterVocabularies(queryClient)
    for (const socket of queryClient.getQueryData(socketTypesQueryOptions().queryKey)!) {
      if (socket.crafting_system)
        require('socket crafting system', sourceDetailQueryOptions(
          'craftingSystem',
          socket.crafting_system.slug,
        ).queryKey)
    }
    for (const item of GALLERY_ITEMS) {
      for (const slot of item.craftingSlots)
        if (slot.craftingSystem)
          require('heading', sourceDetailQueryOptions('craftingSystem', slot.craftingSystem.slug)
            .queryKey)
      requireItem(item)
      for (const set of item.sets) require('set', setDetailQueryOptions(set.slug).queryKey)
      for (const effect of item.effects) requireEffect('effect', effect)
      for (const socket of itemSlots(item))
        for (const option of socket.options)
          for (const effect of option.effects) requireEffect('socket effect', effect)
      for (const quest of item.quests)
        require('quest', questDetailQueryOptions(quest.slug).queryKey)
      for (const chain of item.questChains)
        require('chain', sourceDetailQueryOptions('questChain', chain.slug).queryKey)
      for (const saga of item.sagas)
        require('saga', sourceDetailQueryOptions('saga', saga.slug).queryKey)
      for (const source of [...item.adventurePackDrops, ...item.sourcesBeyondQuests]) {
        if (source.slug === null || source.kind === 'challengePack' || source.kind === 'starter')
          continue
        require('source', sourceDetailQueryOptions(source.kind, source.slug).queryKey)
      }
    }
    for (const specimen of GALLERY_SPECIMENS)
      if ('itemSlug' in specimen) {
        for (const pick of (specimen.socketPicks ?? EMPTY_SOCKET_PICKS).values())
          if (pick.kind === 'augment')
            require('picked augment', augmentDetailQueryOptions(pick.augment.slug).queryKey)
      }
    for (const specimen of GALLERY_SPECIMENS) {
      if (specimen.section !== 'source-cards') continue
      const { kind, slug } = specimen.source
      const source = queryClient.getQueryData<SourceDetail>(
        sourceDetailQueryOptions(kind, slug).queryKey,
      )!
      for (const output of source.recipes.flatMap((recipe) => recipe.outputs)) {
        if (output.kind === 'item') requireItem(output)
        if (output.kind === 'augment')
          require('recipe augment', augmentDetailQueryOptions(output.slug).queryKey)
        if (output.kind === 'setOption' && output.item) requireItem(output.item)
      }
    }
    for (const set of GALLERY_SETS) {
      for (const piece of set.items) requireItem(piece)
      for (const piece of set.augments) {
        const key = augmentDetailQueryOptions(piece.slug).queryKey
        require('set augment', key)
        const augment = queryClient.getQueryData<AugmentDetail>(key)
        for (const effect of augment?.effects ?? []) requireEffect('set augment effect', effect)
      }
      for (const tier of set.tiers)
        for (const effect of tier.effects) requireEffect('set effect', effect)
    }
    for (const augment of GALLERY_AUGMENT_DETAILS)
      for (const effect of augment.effects) requireEffect('augment effect', effect)
    expect(
      GALLERY_ITEMS.some((item) =>
        item.effects.some(
          (effect) =>
            (queryClient.getQueryData<{
              notes?: unknown[]
            }>(effectDetailQueryOptions(effect.slug).queryKey)?.notes?.length ?? 0) > 0,
        ),
      ),
    ).toBe(true)
    const quests = queryClient.getQueriesData<QuestDetail>({ queryKey: ['quests', 'detail'] })
    const sources = queryClient.getQueriesData<SourceDetail>({ queryKey: ['sources'] })
    const places = [...quests, ...sources].map(([, detail]) => detail!)
    for (const place of places) {
      for (const item of place.items) requireItem(item)
      for (const augment of place.augments)
        require('augment', augmentDetailQueryOptions(augment.slug).queryKey)
      for (const { vendor, items, augments } of place.vendorOffers) {
        const key = sourceDetailQueryOptions('vendor', vendor.slug).queryKey
        require('vendor', key)
        const seller = queryClient.getQueryData<SourceDetail>(key)
        const location = 'kind' in place ? seller?.event : seller?.quest
        expect(location).toEqual({ slug: place.slug, name: place.name })
        expect(seller?.items).toEqual(items)
        expect(seller?.augments).toEqual(augments)
      }
      if ('kind' in place && place.kind === 'vendor') {
        if (place.quest) require('vendor quest', questDetailQueryOptions(place.quest.slug).queryKey)
        if (place.event)
          require('vendor event', sourceDetailQueryOptions('event', place.event.slug).queryKey)
      }
      if ('kind' in place && place.kind === 'event') {
        for (const kind of ['items', 'augments'] as const) {
          const products = new Set(place[kind].map((product) => product.slug))
          for (const seller of place.vendorOffers)
            for (const row of seller[kind]) products.add(row.slug)
          expect(kind === 'items' ? place.itemCount : place.augmentCount).toBe(products.size)
        }
      }
    }
    expect(quests.some(([, quest]) => quest!.vendorOffers.length > 1)).toBe(true)
    expect(
      sources.some(([, source]) => source!.kind === 'event' && source!.vendorOffers.length > 0),
    ).toBe(true)
    const targets = queryClient
      .getQueriesData<ApiEffectDetail>({ queryKey: ['effects', 'detail'] })
      .flatMap(([, detail]) => detail?.bonuses ?? [])
    expect(targets.some((bonus) => bonus.target_kind === 'group' && bonus.target_slug)).toBe(true)
    expect(targets.some((bonus) => bonus.target_kind === 'stat' && bonus.target_slug)).toBe(true)
    expect(targets.some((bonus) => bonus.target_slug === null)).toBe(true)
    for (const bonus of targets)
      if (bonus.target_slug) require('target', effectDetailQueryOptions(bonus.target_slug).queryKey)
    expect(missing).toEqual([])
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
describe('ComponentGalleryView', () => {
  it('prefetches neighbouring gallery cards entirely from the seeded detail queries', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const client = new QueryClient()
    seedGalleryQueries(client)
    const itemSlugs = GALLERY_ITEMS.map((item) => item.slug)
    for (const slug of itemSlugs) await prefetchItemCard(client, slug, itemSlugs)
    const effectSlugs = client
      .getQueryCache()
      .getAll()
      .flatMap((query) =>
        query.queryKey[0] === 'effects' && query.queryKey[1] === 'detail'
          ? [query.queryKey[2] as Slug]
          : [],
      )
    for (const slug of effectSlugs) await prefetchEffect(client, slug, effectSlugs)
    expect(fetchSpy).not.toHaveBeenCalled()
    client.clear()
  })
  describe('the complete gallery', () => {
    let container: HTMLElement
    let fetchSpy: MockInstance<typeof fetch>
    beforeEach(() => {
      fetchSpy = vi.spyOn(globalThis, 'fetch')
      container = renderWithQueryClient(
        <HoverCardProvider>
          <ComponentGalleryView />
        </HoverCardProvider>,
      ).container
    })
    it('exhibits every item definition status with the production text in both variants', () => {
      for (const target of new Set(Object.values(COST_LINE_TARGETS))) {
        if (target === null || target === 'item') continue
        for (const state of ITEM_DEFINITION_STATES) {
          const specimen = GALLERY_SPECIMENS.find(
            (specimen) =>
              'target' in specimen && specimen.target === target && specimen.state === state,
          )
          expect(specimen, `${target}: ${state}`).toBeDefined()
          const article = [...container.querySelectorAll('.component-gallery__specimen')].find(
            (article) => article.querySelector('h3')?.textContent === specimen!.title,
          )!
          const expected = renderWithQueryClient(
            <>
              {itemDefinitionStatus(
                target,
                state === 'failed'
                  ? {
                      state,
                      error: new ApiError(API_NETWORK_ERROR, 0, 'Failed to fetch'),
                      path: '/v1/vendors/gallery-merchant',
                      onRetry: () => {},
                    }
                  : { state },
              )}
            </>,
          )
          for (const variant of ['pane', 'hover']) {
            const card = article.querySelector(`.detail-card--${variant}`)!
            expect(card).toHaveTextContent(expected.container.textContent!)
            expect(
              within(card as HTMLElement).queryAllByRole('button', { name: 'Retry' }),
            ).toHaveLength(state === 'failed' ? 1 : 0)
          }
          expected.unmount()
        }
      }
    })
    it('shows one titled section per rail entry and a pane and tooltip per specimen', async () => {
      expect(
        [...container.querySelectorAll('h2.page-section-title')].map(
          (heading) => heading.textContent,
        ),
      ).toEqual(COMPONENT_GALLERY_SECTIONS.map((section) => section.label))
      expect(container.querySelectorAll('.component-gallery__specimen')).toHaveLength(
        GALLERY_SPECIMENS.length,
      )
      expect(container.querySelectorAll('.detail-card--pane').length).toBe(
        container.querySelectorAll(
          '.detail-card--hover:not(.component-gallery__scrolled-card .detail-card--hover)',
        ).length,
      )
      await waitFor(() =>
        expect(
          container.querySelector('.detail-card--pane [data-section-key="status"]'),
        ).not.toBeNull(),
      )
      const shownSectionKeys = new Set(
        [...container.querySelectorAll('.detail-card--pane [data-section-key]')].map((section) =>
          section.getAttribute('data-section-key'),
        ),
      )
      expect(Object.keys(CARD_SECTIONS).filter((key) => !shownSectionKeys.has(key))).toEqual([])
      const keys = within(within(container).getByText('Hover card keys').closest('article')!)
      expect(keys.getByText('Alt to pin')).toBeVisible()
      expect(keys.getByText(matchingFacts('Alt unpin', 'Esc close'))).toBeVisible()
      expect(keys.getByText(matchingFacts('W wiki', 'Alt unpin', 'Esc close'))).toBeVisible()
      expect(fetchSpy).not.toHaveBeenCalled()
    })
  })
  it.each(COMPONENT_GALLERY_SECTIONS)(
    'keeps $label seeds through root StrictMode replay without fetching',
    (section) => {
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response('{}', { status: 500 }))
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      const { container } = render(
        <StrictMode>
          <QueryClientProvider client={queryClient}>
            <HoverCardProvider>
              <GallerySections sections={[section]} />
            </HoverCardProvider>
          </QueryClientProvider>
        </StrictMode>,
      )
      expect(screen.getByRole('heading', { level: 2, name: section.label })).toBeInTheDocument()
      expect(
        [...container.querySelectorAll('.component-gallery__specimen-title')].map(
          (heading) => heading.textContent,
        ),
      ).toEqual(
        GALLERY_SPECIMENS.filter((specimen) => specimen.section === section.id).map(
          (specimen) => specimen.title,
        ),
      )
      if (section.id === 'filters' || section.id === 'facts')
        expect(container.querySelector('.detail-card')).toBeNull()
      expect(fetchSpy).not.toHaveBeenCalled()
    },
  )
})
describe('gallery separated facts', () => {
  it('draws every row, once for each frame width', () => {
    const section = COMPONENT_GALLERY_SECTIONS.find((section) => section.id === 'facts')!
    renderWithQueryClient(<GallerySections sections={[section]} />)
    for (const { title, facts, frameWidthsPx } of GALLERY_FACTS_ROWS) {
      const article = screen.getByRole('heading', { name: title }).closest('article')!
      const labels = facts.map((fact) => (typeof fact === 'string' ? fact : fact.label))
      expect(within(article).getAllByText(matchingFacts(...labels)), title).toHaveLength(
        frameWidthsPx?.length ?? 1,
      )
    }
  })
})
describe('gallery folds', () => {
  it('draws every fold closed and open, and one with nothing folded without a control', () => {
    const section = COMPONENT_GALLERY_SECTIONS.find((section) => section.id === 'folds')!
    renderWithQueryClient(<GallerySections sections={[section]} />)
    for (const { title, fold } of GALLERY_FOLD_SPECIMENS) {
      const article = screen.getByRole('heading', { name: title }).closest('article')!
      const folds = [fold, ...(fold.foldInside ? [fold.foldInside] : [])].filter(
        ({ closedLabel }) => closedLabel !== null,
      )
      expect(
        [...article.querySelectorAll('button')].map((button) =>
          button.getAttribute('aria-expanded'),
        ),
        title,
      ).toEqual([...folds.map(() => 'false'), ...folds.map(() => 'true')])
      for (const { closedLabel } of folds)
        expect(within(article).getByText(closedLabel!), title).toBeInTheDocument()
      const rest = new Set(fold.restRows)
      expect(
        within(article)
          .queryAllByText((text) => rest.has(text))
          .map((row) => row.textContent),
        title,
      ).toEqual(fold.restRows)
    }
  })
})
describe('gallery filters', () => {
  it('rejects an unknown hover kind on an item filter', () => {
    const declaration: typeof ITEM_LIST_FILTERS.bonuses = {
      ...ITEM_LIST_FILTERS.bonuses,
      // @ts-expect-error only registered filter cards can be declared
      hoverKind: 'unknown',
    }
    expect(declaration.hoverKind).toBe('unknown')
  })
  it('leaves an option without a detail slug cardless', () => {
    const client = new GalleryQueryClient()
    expect(
      filterOptionCard(client, 'enchantment', { label: 'Strength', value: 'Strength' }, () => []),
    ).toBeNull()
    client.clear()
  })
  it('seeds ready details for every declared filter hover option', () => {
    const client = new GalleryQueryClient()
    for (const declaration of declaredItemFilters({ canListWeapons: true })) {
      if (declaration.kind !== 'multi' || !declaration.hoverKind) continue
      const vocabulary = client.getQueryData(declaration.optionSource.queryOptions('').queryKey)
      const { options } = declaration.optionSource.toOptionSet({
        shown: vocabulary,
        unsearched: vocabulary,
        values: EMPTY_ITEM_FILTERS,
      })
      expect(options.length, declaration.label).toBeGreaterThan(0)
      for (const option of options.flatMap((option) => [option, ...(option.children ?? [])])) {
        if (option.detailSlug)
          expect(
            filterOptionCard(client, declaration.hoverKind, option, () => options)?.isReady?.(),
            `${declaration.label}: ${option.label}`,
          ).toBe(true)
      }
    }
    client.clear()
  })

  it.each(['Bonuses', 'Attack ability'])(
    'opens an ordinary Strength card from %s without fetching',
    async (chipName) => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch')
      renderWithQueryClient(
        <GallerySections
          sections={COMPONENT_GALLERY_SECTIONS.filter((section) => section.id === 'filters')}
        />,
      )
      const specimen = within(
        screen.getByRole('heading', { name: 'Every chip' }).closest('article')!,
      )
      fireEvent.click(specimen.getByRole('button', { name: chipName }))
      const option = await screen.findByRole('option', { name: /Strength/ })
      fireEvent.pointerMove(cardNameIn(option), { pointerType: 'mouse' })
      const card = await screen.findByRole('dialog')
      expect(within(card).getByText('Strength')).toBeVisible()
      expect(within(card).getByText('Items').closest('.detail-value-row')).toHaveTextContent('12')
      expect(within(card).queryByText(/^Items with/)).toBeNull()
      expect(fetchSpy).not.toHaveBeenCalled()
    },
  )
  it('shows the hovered bonus-type count without fetching', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    renderWithQueryClient(
      <GallerySections
        sections={COMPONENT_GALLERY_SECTIONS.filter((section) => section.id === 'filters')}
      />,
    )
    const specimen = within(screen.getByRole('heading', { name: 'Every chip' }).closest('article')!)
    fireEvent.click(specimen.getByRole('button', { name: 'Bonuses' }))
    const parent = await screen.findByRole('option', { name: /Strength.*Stat/ })
    fireEvent.click(within(parent).getByText(matchingFacts('Stat', 'Any type')))
    const option = screen.getByRole('option', { name: /Strength \(Insightful\)/ })
    const itemCount = option.textContent!.match(/\d+$/)![0]
    fireEvent.pointerMove(cardNameIn(option), { pointerType: 'mouse' })
    const card = await screen.findByRole('dialog')
    expect(
      within(card).getByText('Items with Insightful').closest('.detail-value-row'),
    ).toHaveTextContent(itemCount)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  describe('the gallery in StrictMode', () => {
    let fetchSpy: MockInstance<typeof fetch>
    beforeEach(() => {
      fetchSpy = vi.spyOn(globalThis, 'fetch')
      renderWithQueryClient(
        <StrictMode>
          <HoverCardProvider>
            <ComponentGalleryView />
          </HoverCardProvider>
        </StrictMode>,
      )
    })
    it('shows a seeded rejected saved value without fetching', () => {
      const specimen = GALLERY_SPECIMENS.find(
        (specimen) => specimen.section === 'filters' && specimen.rejectedValue,
      )
      expect(specimen).toBeDefined()
      if (!specimen || specimen.section !== 'filters' || !specimen.rejectedValue)
        throw new Error('Missing rejected filter specimen')
      const declaration = Object.values(ITEM_LIST_FILTERS).find(
        ({ parameter }) => parameter === specimen.rejectedValue!.parameter,
      )!
      const shownSpecimen = within(
        screen.getByRole('heading', { name: specimen.title, level: 3 }).closest('article')!,
      )
      expect(
        shownSpecimen.getByText(
          `${declaration.label}: "${specimen.rejectedValue.value}" is no longer in the game data.`,
        ),
      ).toBeInTheDocument()
      expect(
        shownSpecimen.getByRole('button', { name: `Remove from ${declaration.label}` }),
      ).toBeInTheDocument()
      expect(fetchSpy).not.toHaveBeenCalled()
    })
  })
  it('seeds every option source and exhibits every restored-label source', () => {
    const client = new QueryClient()
    seedGalleryFilterVocabularies(client)
    const filterSpecimens = GALLERY_SPECIMENS.filter((specimen) => specimen.section === 'filters')
    const shownLabelSources = new Set<string>()
    for (const key of Object.keys(ITEM_LIST_FILTERS) as Array<keyof typeof ITEM_LIST_FILTERS>) {
      const { optionSource } = ITEM_LIST_FILTERS[key]
      const vocabulary = client.getQueryData(optionSource.queryOptions('').queryKey)
      expect(vocabulary, key).toBeDefined()
      let hasDistinctSeededLabel = false
      for (const specimen of filterSpecimens) {
        const selectedValues = specimen.filters[key]
        if (selectedValues.length === 0) continue
        shownLabelSources.add(optionSource.restoredLabelSource)
        const { options } = optionSource.toOptionSet({
          shown: vocabulary,
          unsearched: vocabulary,
          values: specimen.filters,
        })
        hasDistinctSeededLabel ||= selectedValues.some((value) =>
          options.some((option) => option.value === value && option.label !== value),
        )
      }
      if (optionSource.restoredLabelSource === 'vocabulary')
        expect
          .soft(hasDistinctSeededLabel, `${key} needs a selected vocabulary-labelled specimen`)
          .toBe(true)
    }
    expect(shownLabelSources).toEqual(
      new Set(
        Object.values(ITEM_LIST_FILTERS).map(
          ({ optionSource }) => optionSource.restoredLabelSource,
        ),
      ),
    )
    client.clear()
  })
})
