import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import { namedByFacts } from '../../../../test/matchingFacts'
import type { ApiItemDetail, ApiAugment } from '../../../../lib/api'
import { toItem, toAugmentSummary } from '../../queries/items'
import chime from '../../queries/fixtures/item-epic-blasting-chime.json'
import prismatic from '../../queries/fixtures/item-prismatic-cloak-blue-level-26.json'
import collective from '../../queries/fixtures/item-legendary-collective-sight.json'
import titan from '../../queries/fixtures/item-titan-control-matrix.json'
import dragonplate from '../../queries/fixtures/item-flawless-black-dragonplate-armor.json'
import blue from '../../queries/fixtures/augments-picker-blue.json'
import greensteel from '../../queries/fixtures/item-legendary-green-steel-bastard-sword.json'
import tierOne from '../../queries/fixtures/augments-legendary-greensteel-tier-one.json'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'
import type { SocketPicks, SocketPick } from './socketPicks'
import { createCostLine } from '../../../../lib/costLine'
import {
  GALLERY_AUGMENTS,
  GALLERY_FILLED_SOCKET_PICKS,
  GALLERY_SEVERAL_RECIPES_ITEM,
  GALLERY_SEVERAL_RECIPES_PICKS,
  galleryItemBySlug,
  gallerySlug,
} from '../../dev/galleryItems'
import { useSocketPreview } from '../../hooks/useSocketPreview'
import type { JSX } from 'react'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it.each([ItemDetailCard, ItemHoverCard])(
  'shows Total first and opens every captured upgrade from the more line in %s',
  (Card) => {
    const item = toItem(apiFixture(chime) as ApiItemDetail)
    const picks: SocketPicks = new Map(
      item.craftingSlots.map((slot) => [
        `socket-${slot.sortOrder}`,
        { kind: 'option', position: 0, option: slot.options[0], recipePosition: 0 },
      ]),
    )
    const { container } = render(<Card item={item} socketPicks={{ kind: 'readonly', picks }} />)
    const toggle = screen.getByRole('button', { name: /Cost to craft/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const section = container.querySelector('[data-section-key="cost-to-craft"]')!
    expect(section.querySelector('.resources-craft-total')).toHaveTextContent('Total')
    fireEvent.click(
      within(section as HTMLElement).getByRole('button', { name: /more ingredient|Show recipes/ }),
    )
    const rows = [...section.querySelectorAll('.resources-craft-pick')]
    expect(rows).toHaveLength(item.craftingSlots.length)
    for (let index = 0; index < chime.crafting_slots.length; index++) {
      const recipe = chime.crafting_slots[index].options[0].crafting[0]
      expect(rows[index].querySelector('.section-label')).toHaveTextContent(
        item.craftingSlots[index].name!,
      )
      expect(rows[index].querySelector('.resources-craft-pick-title')).toHaveTextContent(
        item.craftingSlots[index].options[0].name,
      )
      expect(
        [...rows[index].querySelectorAll('.cost-line')].map((line) => line.textContent),
      ).toEqual(recipe.cost.map((line) => `${line.quantity} × ${line.name}`))
      expect(within(rows[index] as HTMLElement).queryByRole('button')).toBeNull()
    }
    const expected = new Map<string, { quantity: number; name: string }>()
    for (const slot of chime.crafting_slots)
      for (const line of slot.options[0].crafting[0].cost) {
        const key = JSON.stringify([line.kind, line.slug])
        expected.set(key, {
          name: line.name,
          quantity: (expected.get(key)?.quantity ?? 0) + line.quantity,
        })
      }
    expect(
      [...section.querySelectorAll('.resources-craft-total-lines .cost-line')].map(
        (line) => line.textContent,
      ),
    ).toEqual(
      [...expected.values()]
        .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
        .map((line) => `${line.quantity} × ${line.name}`),
    )
  },
)

it('has no cost section without picks or for a random-effect pick', () => {
  const item = toItem(apiFixture(prismatic) as ApiItemDetail)
  const { container, rerender } = render(<ItemDetailCard item={item} />)
  expect(container.querySelector('[data-section-key="cost-to-craft"]')).toBeNull()
  const slot = item.randomEffects[0]
  rerender(
    <ItemDetailCard
      item={item}
      socketPicks={{
        kind: 'readonly',
        picks: new Map([
          [
            `socket-${slot.sortOrder}`,
            { kind: 'option', option: slot.options[0], position: 0, recipePosition: 0 },
          ],
        ]),
      }}
    />,
  )
  expect(container.querySelector('[data-section-key="cost-to-craft"]')).toBeNull()
})

it('notes an unlinked fixed option even before another pick has a cost', () => {
  const item = toItem(apiFixture(dragonplate) as ApiItemDetail)
  const slot = item.craftingSlots.find((slot) =>
    slot.options.some((option) => option.recipes.length === 0),
  )!
  const position = slot.options.findIndex((option) => option.recipes.length === 0)
  const option = slot.options[position]
  const picks = new Map<string, SocketPick>([
    [`socket-${slot.sortOrder}`, { kind: 'option', position, option, recipePosition: 0 }],
  ])
  const { container, rerender } = render(
    <ItemDetailCard item={item} socketPicks={{ kind: 'readonly', picks }} />,
  )
  expect(container.querySelector('.resources-craft-cost-note')).toHaveTextContent(
    `${option.name}: No cost listed.`,
  )
  expect(container.querySelector('.resources-craft-cost .cost-line-list')).toBeNull()
  const socket = item.augmentSockets.find((socket) => socket.label === 'blue')!
  const captured = blue.augments.find((augment) =>
    augment.crafting.some((recipe) => recipe.cost.length > 0),
  )!
  picks.set(`socket-${socket.sortOrder}`, {
    kind: 'augment',
    augment: toAugmentSummary(apiFixture(captured) as ApiAugment),
    recipePosition: 0,
  })
  rerender(<ItemDetailCard item={item} socketPicks={{ kind: 'readonly', picks: new Map(picks) }} />)
  expect(container.querySelector('.resources-craft-cost-note')).toHaveTextContent(
    `${option.name}: No cost listed.`,
  )
  expect(container.querySelectorAll('.resources-craft-cost .resources-craft-pick')).toHaveLength(1)
  expect(container.querySelector('.resources-craft-total')).toBeNull()
  expect(container.querySelector('.resources-craft-cost .fold__control')).toBeNull()
})

describe.each([
  ['pane', ItemDetailCard],
  ['hover', ItemHoverCard],
] as const)('a pick with no known recipe in the %s', (_variant, Card) => {
  const item = toItem(apiFixture(titan) as ApiItemDetail)
  const slot = item.craftingSlots[0]
  const [capturedOption] = titan.crafting_slots[0].options
  const unknownRecipePick: readonly [string, SocketPick] = [
    `socket-${slot.sortOrder}`,
    { kind: 'option', position: 0, option: slot.options[0], recipePosition: 0 },
  ]
  const reasonSentence = `${titan.crafting_slots[0].name}, ${capturedOption.name}: ${capturedOption.no_recipe_reasons[0].no_recipe_reason}`

  it('says why in place of “No cost listed”', () => {
    const { container } = render(
      <Card item={item} socketPicks={{ kind: 'readonly', picks: new Map([unknownRecipePick]) }} />,
    )
    expect(container.querySelector('.resources-craft-cost')!.textContent).toBe(reasonSentence)
  })

  it('counts among the picks, adds nothing to Total and waits behind the more line', () => {
    const sockets = item.augmentSockets.slice(0, 2)
    const pricedAugments = blue.augments
      .filter(
        (augment) =>
          sockets.every((socket) =>
            augment.slots.some(({ slug }) => slug === socket.slotTypeSlug),
          ) && augment.crafting.some((recipe) => recipe.cost.length > 0),
      )
      .map((augment) => toAugmentSummary(apiFixture(augment) as ApiAugment))
    const pricedPicks = sockets.map((socket, index): readonly [string, SocketPick] => [
      `socket-${socket.sortOrder}`,
      { kind: 'augment', augment: pricedAugments[index], recipePosition: 0 },
    ])
    const card = (picks: readonly (readonly [string, SocketPick])[]): JSX.Element => (
      <Card item={item} socketPicks={{ kind: 'readonly', picks: new Map(picks) }} />
    )
    const { container, rerender } = render(card(pricedPicks))
    const totalText = (): string | null =>
      container.querySelector('.resources-craft-total')!.textContent
    const pricedTotal = totalText()
    rerender(card([unknownRecipePick, ...pricedPicks]))
    expect(screen.getByRole('button', { name: 'Cost to craft 3 picks' })).toBeInTheDocument()
    expect(totalText()).toBe(pricedTotal)
    expect(container.querySelector('.resources-craft-cost-note')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /more ingredient|Show recipes/ }))
    expect(container.querySelector('.resources-craft-cost-note')!.textContent).toBe(reasonSentence)
    expect(container.querySelectorAll('.resources-craft-pick')).toHaveLength(pricedPicks.length)
  })
})

for (const pickCount of [1, 2, 3]) {
  it.each([5, 6, 7])(
    `shows the first five of %i ingredients for ${pickCount} picks`,
    (ingredientCount) => {
      const item = toItem(apiFixture(chime) as ApiItemDetail)
      const template = item.craftingSlots[0]
      const costLines = Array.from({ length: ingredientCount }, (_, index) =>
        createCostLine(
          'ingredient',
          gallerySlug(`cost-${index}`),
          `Ingredient ${index}`,
          index + 1,
        ),
      )
      const slots = Array.from({ length: pickCount }, (_, index) => ({
        ...template,
        sortOrder: index,
        name: `Tier ${index + 1}`,
        options: [
          { ...template.options[0], recipes: [{ ...template.options[0].recipes[0], costLines }] },
        ],
      }))
      const picks: SocketPicks = new Map(
        slots.map((slot) => [
          `socket-${slot.sortOrder}`,
          { kind: 'option', option: slot.options[0], position: 0, recipePosition: 0 },
        ]),
      )
      const { container } = render(
        <ItemDetailCard
          item={{ ...item, craftingSlots: slots }}
          socketPicks={{ kind: 'readonly', picks }}
        />,
      )
      const section = container.querySelector('[data-section-key="cost-to-craft"]')!
      const heading = within(section as HTMLElement).getByRole('button', {
        name: `Cost to craft ${pickCount} ${pickCount === 1 ? 'pick' : 'picks'}`,
      })
      if (pickCount === 1) {
        expect(section.querySelector('.resources-craft-total')).toBeNull()
        expect(section.querySelector('.fold__control')).toBeNull()
        expect(section.querySelectorAll('.cost-line')).toHaveLength(ingredientCount)
        return
      }
      expect(section.querySelectorAll('.resources-craft-total-lines .cost-line')).toHaveLength(5)
      expect(section.querySelectorAll('.resources-craft-pick')).toHaveLength(0)
      const more = within(section as HTMLElement).getByRole('button', {
        name:
          ingredientCount === 5
            ? 'Show recipes'
            : `${ingredientCount - 5} more ${ingredientCount === 6 ? 'ingredient' : 'ingredients'} and recipes`,
      })
      fireEvent.click(more)
      expect(more).toHaveAccessibleName('Show less')
      expect(more).toHaveAttribute('aria-expanded', 'true')
      expect(section.querySelectorAll('.resources-craft-total-lines .cost-line')).toHaveLength(
        ingredientCount,
      )
      expect(section.querySelectorAll('.resources-craft-pick')).toHaveLength(pickCount)
      fireEvent.click(more)
      expect(section.querySelectorAll('.resources-craft-pick')).toHaveLength(0)
      fireEvent.click(heading)
      expect(heading).toHaveAccessibleName(
        namedByFacts(`Cost to craft ${pickCount} picks`, `${ingredientCount} ingredients`),
      )
    },
  )
}

it('keeps the Total open through any change of picks, until the reader closes it', () => {
  const item = toItem(apiFixture(chime) as ApiItemDetail)
  const picks = item.craftingSlots.map(
    (slot) =>
      [
        `socket-${slot.sortOrder}`,
        { kind: 'option', position: 0, option: slot.options[0], recipePosition: 0 },
      ] as const,
  )
  let input!: ReturnType<typeof useSocketPreview>
  function Preview(): JSX.Element {
    input = useSocketPreview(new Map(picks))
    return <ItemDetailCard item={item} socketPicks={input} />
  }
  const { container } = render(<Preview />)
  const total = (): Element | null => container.querySelector('.resources-craft-total')
  const line = (): HTMLElement => total()!.querySelector<HTMLElement>('.fold__control')!
  const [firstKey] = picks[0]
  const changesThatHideTheTotal = [
    () => input.clear(firstKey),
    () => input.clearAll(),
    () => picks.forEach(([key]) => input.clear(key)),
  ]
  fireEvent.click(line())
  for (const isExpanded of ['true', 'false']) {
    for (const hideTotal of changesThatHideTheTotal) {
      act(hideTotal)
      expect(total()).toBeNull()
      act(() => picks.forEach(([key, pick]) => input.choose(key, pick)))
      expect(line()).toHaveAttribute('aria-expanded', isExpanded)
    }
    fireEvent.click(line())
  }
})

function renderSixRecipes(kind: 'preview' | 'readonly'): {
  pick: HTMLElement
  shownCost: () => (string | null)[]
  costOf: (position: number) => string[]
} {
  const item = toItem(apiFixture(greensteel) as ApiItemDetail)
  const captured = tierOne.augments.find((augment) => augment.crafting.length === 6)!
  const socket = item.craftingSlots.find((slot) =>
    captured.slots.some(({ slug }) => slug === slot.slotTypeSlug),
  )!
  const augment = toAugmentSummary(apiFixture(captured) as ApiAugment)
  function Preview(): JSX.Element {
    const input = useSocketPreview(
      new Map([[`socket-${socket.sortOrder}`, { kind: 'augment', augment, recipePosition: 0 }]]),
    )
    return (
      <ItemDetailCard
        item={item}
        socketPicks={kind === 'readonly' ? { kind, picks: input.picks } : input}
      />
    )
  }
  const { container } = render(<Preview />)
  const pick = container.querySelector<HTMLElement>('.resources-craft-pick')!
  return {
    pick,
    shownCost: () =>
      [...pick.querySelectorAll('.resources-craft-recipe-cost[data-active="true"] .cost-line')].map(
        (line) => line.textContent,
      ),
    costOf: (position) =>
      augment.recipes[position].costLines.map((line) => `${line.quantity} × ${line.name}`),
  }
}

it('titles a pick by its augment under its slot and chooses a recipe from the list', async () => {
  const { pick, shownCost, costOf } = renderSixRecipes('preview')
  expect(pick.querySelector('.section-label')).toHaveTextContent('Green Steel Tier 1 Slot')
  expect(pick.querySelector('.resources-craft-pick-title')).toHaveTextContent(
    '+35 Enhancement bonus to MRR',
  )
  const button = within(pick).getByRole('button', { name: /^Recipe/ })
  expect(button).toHaveAccessibleName('Recipe 1 of 6, Green Steel Tier 1 Slot')
  expect(button).toHaveAttribute('aria-expanded', 'false')
  expect(shownCost()).toEqual(costOf(0))

  await userEvent.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'true')
  const list = screen.getByRole('group', { name: 'Green Steel Tier 1 Slot recipes' })
  const recipes = within(list).getAllByRole('button')
  expect(recipes).toHaveLength(6)
  expect(recipes[0]).toHaveAttribute('aria-current', 'true')
  expect(recipes[0]).toHaveFocus()
  expect(recipes[1]).toHaveAccessibleName('Recipe 2 uses Legendary Inferior Focus of Earth')

  await userEvent.click(recipes[1])
  expect(list).not.toBeInTheDocument()
  expect(button).toHaveFocus()
  expect(button).toHaveAccessibleName('Recipe 2 of 6, Green Steel Tier 1 Slot')
  expect(shownCost()).toEqual(costOf(1))

  await userEvent.keyboard('{Enter}')
  expect(screen.getByRole('button', { name: /^Recipe 2 uses/ })).toHaveFocus()
  await userEvent.tab()
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('group', { name: /recipes$/ })).toBeNull()
  expect(button).toHaveFocus()
  expect(shownCost()).toEqual(costOf(1))
})

describe('every place that names a picked slot', () => {
  function shownSlotNames(container: HTMLElement, rowKey: string): Record<string, string> {
    const row = container.querySelector<HTMLElement>(`[data-row-key="${rowKey}"]`)!
    const gem = row.querySelector('.augment-slot-symbol')
    const cost = container.querySelector('.resources-craft-cost')!
    fireEvent.click(row)
    const list = document.querySelector('.resources-socket-picker')!
    const names = {
      underPick: row.querySelector('.resources-socket-description')?.textContent,
      gemLabel: gem?.getAttribute('aria-label'),
      gemTooltip: gem?.getAttribute('title'),
      clear: row
        .querySelector('[aria-label^="Clear "]')
        ?.getAttribute('aria-label')
        ?.match(/^Clear (.+): /)?.[1],
      costHeading: cost.querySelector('.section-label')?.textContent,
      costNote: cost.querySelector('.resources-craft-cost-note')?.textContent.split(', ')[0],
      recipeButton: cost
        .querySelector('.resources-recipe-button')
        ?.getAttribute('aria-label')
        ?.replace(/^Recipe \d+ of \d+, /, ''),
      choices: list.getAttribute('aria-label')?.replace(/ choices$/, ''),
      search: list
        .querySelector('input')
        ?.getAttribute('aria-label')
        ?.replace(/^Search (.+) choices$/, '$1'),
    }
    return Object.fromEntries(
      Object.entries(names).filter((entry): entry is [string, string] => entry[1] != null),
    )
  }
  const everyPickedSlot = ['underPick', 'clear', 'choices', 'search']
  const blueSocket = titan.augment_sockets.find((socket) => socket.slot_type.name === 'blue')!
  const sixRecipeAugment = tierOne.augments.find((augment) => augment.crafting.length === 6)!
  const tierOneSlot = greensteel.crafting_slots.find((slot) =>
    sixRecipeAugment.slots.some(({ slug }) => slug === slot.slot_type.slug),
  )!
  it.each([
    {
      pick: 'a priced augment in a blue slot',
      itemCapture: titan,
      sortOrder: blueSocket.sort_order,
      augment: blue.augments.find((augment) =>
        augment.crafting.some((recipe) => recipe.cost.length > 0),
      )!,
      name: 'Blue Augment Slot',
      places: ['gemTooltip', 'costHeading'],
    },
    {
      pick: 'an uncosted augment in a blue slot',
      itemCapture: titan,
      sortOrder: blueSocket.sort_order,
      augment: blue.augments.find((augment) => augment.crafting.length === 0)!,
      name: 'Blue Augment Slot',
      places: ['gemTooltip', 'costNote'],
    },
    {
      pick: 'an augment with six recipes in a crafting slot',
      itemCapture: greensteel,
      sortOrder: tierOneSlot.sort_order,
      augment: sixRecipeAugment,
      name: tierOneSlot.name,
      places: ['costHeading', 'recipeButton'],
    },
  ])('says the same for $pick', ({ itemCapture, sortOrder, augment, name, places }) => {
    const key = `socket-${sortOrder}`
    function Preview(): JSX.Element {
      const input = useSocketPreview(
        new Map([
          [
            key,
            {
              kind: 'augment',
              augment: toAugmentSummary(apiFixture(augment) as ApiAugment),
              recipePosition: 0,
            },
          ],
        ]),
      )
      return (
        <ItemDetailCard
          item={toItem(apiFixture(itemCapture) as ApiItemDetail)}
          socketPicks={input}
        />
      )
    }
    const { container } = render(<Preview />)
    expect(shownSlotNames(container, key)).toEqual(
      Object.fromEntries([...everyPickedSlot, ...places].map((place) => [place, name])),
    )
  })
})

it('counts the recipes in plain text when picks are read-only', () => {
  const { pick } = renderSixRecipes('readonly')
  expect(pick.querySelector('.resources-craft-pick-line')).toHaveTextContent(
    '+35 Enhancement bonus to MRR',
  )
  expect(pick.querySelector('.resources-recipe-count')).toHaveTextContent('Recipe 1 of 6')
  expect(within(pick).queryByRole('button', { name: /^Recipe/ })).toBeNull()
})

it('opens a card from a pick’s name exactly when its enchantment row opens one', () => {
  const hasCardByName = new Map<string, boolean>()
  for (const { item, picks } of [
    { item: GALLERY_SEVERAL_RECIPES_ITEM, picks: GALLERY_SEVERAL_RECIPES_PICKS },
    { item: galleryItemBySlug(gallerySlug('filled-sockets')), picks: GALLERY_FILLED_SOCKET_PICKS },
  ]) {
    const { container, unmount } = render(
      <ItemDetailCard item={item} socketPicks={{ kind: 'readonly', picks }} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /more ingredient|Show recipes/ }))
    for (const pick of container.querySelectorAll('.resources-craft-pick')) {
      const title = pick.querySelector('.resources-craft-pick-title')!
      const row = [...container.querySelectorAll('.ledger-row[data-row-key^="socket-"]')].find(
        (candidate) =>
          candidate.querySelector('.resources-effect-name__text')?.firstChild?.textContent ===
          title.textContent,
      )!
      const hasCard = title.querySelector('.resources-hover-anchor') !== null
      expect(hasCard, title.textContent).toBe(row.hasAttribute('data-hover-card-kind'))
      hasCardByName.set(title.textContent, hasCard)
    }
    unmount()
  }
  expect(hasCardByName.get(GALLERY_AUGMENTS[2].name)).toBe(true)
  expect(hasCardByName.get('Forged Blade')).toBe(false)
  expect(hasCardByName.get('Tempered Core')).toBe(false)
})

it('says where a pick is made only when the heading above its slot does not', async () => {
  const { pick } = renderSixRecipes('preview')
  expect(pick.querySelector('.resources-craft-recipe-place')).toBeNull()
  cleanup()

  const item = toItem(apiFixture(collective) as ApiItemDetail)
  const socket = item.augmentSockets.find((socket) => socket.label === 'blue')!
  const captured = blue.augments.find((augment) => augment.crafting.length > 0)!
  const { container } = render(
    <ItemDetailCard
      item={item}
      socketPicks={{
        kind: 'readonly',
        picks: new Map([
          [
            `socket-${socket.sortOrder}`,
            {
              kind: 'augment',
              augment: toAugmentSummary(apiFixture(captured) as ApiAugment),
              recipePosition: 0,
            },
          ],
        ]),
      }}
    />,
  )
  expect(container.querySelector('.resources-craft-recipe-place')).toHaveTextContent(
    captured.crafting[0].system.name,
  )
})

it('names the place of the chosen recipe when recipes are made in two places', async () => {
  function Preview(): JSX.Element {
    const input = useSocketPreview(GALLERY_SEVERAL_RECIPES_PICKS)
    return <ItemDetailCard item={GALLERY_SEVERAL_RECIPES_ITEM} socketPicks={input} />
  }
  const { container } = render(<Preview />)
  await userEvent.click(screen.getByRole('button', { name: /more ingredient/ }))
  const picks = [...container.querySelectorAll<HTMLElement>('.resources-craft-pick')]
  const placeCounts = picks.map(
    (pick) => pick.querySelectorAll('.resources-craft-recipe-place').length,
  )
  expect(placeCounts).toEqual([0, 2, 0])
  const shownPlace = (): string | null =>
    picks[1].querySelector('[data-active="true"] .resources-craft-recipe-place')!.textContent
  expect(shownPlace()).toBe('Gallery Forge')
  await userEvent.click(within(picks[1]).getByRole('button'))
  await userEvent.click(
    screen.getByRole('button', { name: namedByFacts('Recipe 2 Gallery Altar', 'uses Pearl') }),
  )
  expect(shownPlace()).toBe('Gallery Altar')
})
