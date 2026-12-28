import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { HoverCardProvider } from '../../../../components'
import type { ApiAugment, ApiCraftingSystemDetail } from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import { render } from '../../../../test/renderWithQueryClient'
import openapi from '../../../../lib/api/openapi/v1.json'
import slaveLordsResponse from '../../queries/fixtures/crafting-system-slave-lords-crafting.json'
import stoneResponse from '../../queries/fixtures/crafting-system-stone-of-change.json'
import dampenedResponse from '../../queries/fixtures/crafting-system-dampened.json'
import zhentarimResponse from '../../queries/fixtures/crafting-system-zhentarim-attuned.json'
import tomeResponse from '../../queries/fixtures/crafting-system-tome-of-untold-legends.json'
import weaponryResponse from '../../queries/fixtures/crafting-system-weaponry-of-the-golden-age.json'
import alchemicalResponse from '../../queries/fixtures/crafting-system-alchemical-crafting.json'
import runeArmResetResponse from '../../queries/fixtures/crafting-system-rune-arm-reset.json'
import nearlyCompleteResponse from '../../queries/fixtures/crafting-system-nearly-complete.json'
import mikromSumResponse from '../../queries/fixtures/crafting-system-mikrom-sum.json'
import fountainResponse from '../../queries/fixtures/crafting-system-fountain-of-necrotic-might.json'
import augmentResponse from '../../queries/fixtures/augment-alluring-elocution.json'
import { toCraftingSystem } from '../../queries/sources'
import { toAugmentSummary } from '../../queries/items'
import { sourceDetailQueryOptions } from '../../queries/useItems'
import { SourceDetailCard, SourceHoverCard } from './ResourceHoverCards'
import { RecipeRow } from './RecipeRow'
import type { Socket } from '../../queries/sockets'
import { slotName } from './slotName'
import { gallerySlug, gallerySourceDetail } from '../../dev/galleryItems'
import { recipeHeading } from './recipeHeading'
import { RECIPE_ROW_PARTS, RECIPE_UNSHOWN_KEYS } from './recipeRowParts'

const slaveLords = apiFixture(slaveLordsResponse)
const stone = apiFixture(stoneResponse)
const dampened = apiFixture(dampenedResponse)
const zhentarim = apiFixture(zhentarimResponse)
const tome = apiFixture(tomeResponse)
const weaponry = apiFixture(weaponryResponse)
const alchemical = apiFixture(alchemicalResponse)
const runeArmReset = apiFixture(runeArmResetResponse)
const nearlyComplete = apiFixture(nearlyCompleteResponse)
const mikromSum = apiFixture(mikromSumResponse)
const fountain = apiFixture(fountainResponse)
const augment = apiFixture(augmentResponse)
const tierLabels = new Map([
  ['heroic', 'Heroic'],
  ['epic', 'Epic'],
  ['legendary', 'Legendary'],
  ['any', ''],
])
const socketArticles = new Map([
  ['red', 'a'],
  ['orange', 'an'],
  ['purple', 'a'],
  ['green', 'a'],
  ['crafting: upgradeable item (black abbot)', 'a'],
])
const recipeCases = [
  { variant: 'augments and cost', system: slaveLords, index: 0 },
  {
    variant: 'rule cost',
    system: stone,
    index: stone.recipes.findIndex((recipe) =>
      recipe.cost.some((line) => line.kind === 'item_rule'),
    ),
  },
  { variant: 'item cost', system: dampened, index: 0 },
  {
    variant: 'socket',
    system: zhentarim,
    index: zhentarim.recipes.findIndex((recipe) => recipe.grants_sockets.length > 0),
  },
  {
    variant: 'ingredient',
    system: tome,
    index: tome.recipes.findIndex((recipe) => recipe.yields_ingredient !== null),
  },
  {
    variant: 'consumed outputs and a recipe group starting with its tier',
    system: weaponry,
    index: weaponry.recipes.findIndex((recipe) =>
      recipe.recipe_group?.toLowerCase().startsWith(recipe.tier),
    ),
    doesGroupNameTier: true,
  },
  {
    variant: 'a recipe group naming its tier in the middle',
    system: nearlyComplete,
    index: nearlyComplete.recipes.findIndex(
      (recipe) =>
        recipe.recipe_group?.toLowerCase().includes(recipe.tier) &&
        !recipe.recipe_group.toLowerCase().startsWith(recipe.tier),
    ),
    doesGroupNameTier: true,
  },
  {
    variant: 'an upgrade whose choices are named after another item',
    system: mikromSum,
    index: mikromSum.recipes.findIndex(
      (recipe) =>
        recipe.upgrades_items.length === 1 &&
        recipe.set_options.some((option) => option.set.name !== recipe.upgrades_items[0].name),
    ),
  },
  {
    variant: 'several choices of one item',
    system: mikromSum,
    index: mikromSum.recipes.findIndex(
      (recipe) => recipe.upgrades_items.length === 1 && recipe.set_options.length > 1,
    ),
  },
  {
    variant: 'seven choices of one item',
    system: mikromSum,
    index: mikromSum.recipes.findIndex(
      (recipe) => recipe.upgrades_items.length === 1 && recipe.set_options.length === 7,
    ),
  },
  {
    variant: 'twenty augments',
    system: slaveLords,
    index: slaveLords.recipes.findIndex((recipe) => recipe.augments.length === 20),
  },
  {
    variant: 'one choice of two items',
    system: alchemical,
    index: alchemical.recipes.findIndex(
      (recipe) => recipe.upgrades_items.length === 2 && recipe.set_options.length === 1,
    ),
  },
  {
    variant: 'primary choices that differ between the items sharing the recipe',
    system: fountain,
    index: fountain.recipes.findIndex((recipe) => recipe.option.endsWith('Primary Augment')),
    doesVaryByItem: true,
  },
  {
    variant: 'secondary choices that differ between the items sharing the recipe',
    system: fountain,
    index: fountain.recipes.findIndex((recipe) => recipe.option.endsWith('Secondary Augment')),
    doesVaryByItem: true,
  },
  {
    variant: 'augment and socket together',
    system: alchemical,
    index: alchemical.recipes.findIndex(
      (recipe) => recipe.augments.length > 0 && recipe.grants_sockets.length > 0,
    ),
  },
  {
    variant: 'crafting slot',
    system: fountain,
    index: fountain.recipes.findIndex((recipe) =>
      recipe.grants_sockets.some((socket) => socket.kind === 'crafting_slot'),
    ),
  },
  {
    variant: 'orange socket',
    system: alchemical,
    index: alchemical.recipes.findIndex((recipe) =>
      recipe.grants_sockets.some((socket) => socket.label === 'orange'),
    ),
  },
  {
    variant: 'no cost or consumed output',
    system: runeArmReset,
    index: runeArmReset.recipes.findIndex(
      (recipe) => recipe.cost.length === 0 && recipe.consumed_outputs === null,
    ),
  },
]

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it.each([
  ['Heroic', ['Heroic']],
  ['Upgrade (HEROIC)', ['Upgrade (HEROIC)']],
  ['Legendary upgrade', ['Heroic', 'Legendary upgrade']],
  ['Preheroic upgrade', ['Heroic', 'Preheroic upgrade']],
])(
  'preserves the recipe group %s and suppresses only its own whole tier word',
  (recipeGroup, facts) => {
    const recipe = toCraftingSystem(slaveLords as ApiCraftingSystemDetail).recipes[0]
    expect(recipeHeading({ ...recipe, tier: 'heroic', recipeGroup }).facts).toEqual(facts)
  },
)

for (const [variant, Card] of [
  ['pane', SourceDetailCard],
  ['hover', SourceHoverCard],
] as const) {
  it.each(recipeCases)(
    `shows every part of $variant in the ${variant} card`,
    ({ system, index, doesGroupNameTier, doesVaryByItem }) => {
      expect(index).toBeGreaterThanOrEqual(0)
      const { container } = render(
        <Card source={toCraftingSystem(system as ApiCraftingSystemDetail)} />,
      )
      const section = container.querySelector('[data-section-key="recipes"]')!
      const moreRecipes = section.querySelector(':scope > .fold__line .fold__control')
      if (moreRecipes) fireEvent.click(moreRecipes)
      const rows = section.querySelectorAll('.resources-recipe-row')
      const row = rows[index]
      expect(row).toBeDefined()
      const recipe = system.recipes[index]
      expect(row.querySelector('.resources-recipe-row__name')).toHaveTextContent(recipe.option)
      if (doesGroupNameTier)
        expect(row.querySelector('.resources-recipe-row__tier-group')?.textContent).toBe(
          recipe.recipe_group,
        )
      system.recipes.forEach((captured, index) => {
        const heading =
          rows[index].querySelector('.resources-recipe-row__tier-group')?.textContent ?? ''
        const tierLabel = tierLabels.get(captured.tier)
        expect(tierLabel).toBeDefined()
        if (captured.recipe_group) expect(heading).toContain(captured.recipe_group)
        else expect(heading).toBe(tierLabel)
        if (tierLabel) {
          const tierWords = heading.match(new RegExp(`\\b${tierLabel}\\b`, 'gi')) ?? []
          expect(tierWords, `${captured.option}: ${heading}`).toHaveLength(1)
        } else expect(heading).toBe(captured.recipe_group ?? '')
      })
      const choices = [...new Set(recipe.set_options.map((option) => option.name))]
      const outputs = [
        ...recipe.items.map((item) => item.name),
        ...recipe.augments.map((augment) => augment.name),
        ...choices,
        ...(recipe.yields_ingredient ? [recipe.yields_ingredient] : []),
      ]
      const makes = row.querySelector<HTMLElement>('.resources-recipe-row__makes')
      if (makes) {
        const shownOutputs = (): (string | null)[] =>
          [...makes.querySelectorAll('li')].map((output) => output.textContent)
        expect(makes.firstElementChild).toHaveTextContent('Makes')
        expect(
          makes.querySelector('.resources-recipe-row__choices-heading')?.textContent ?? null,
        ).toBe(
          choices.length === 0
            ? null
            : recipe.upgrades_items.length === 1
              ? recipe.upgrades_items[0].name
              : doesVaryByItem
                ? '(varies by item)'
                : null,
        )
        expect(shownOutputs()).toEqual(outputs.slice(0, 3))
        const moreOutputs = within(makes).queryByRole('button', { name: /^\+\d+ more$/ })
        if (outputs.length <= 3) expect(moreOutputs).toBeNull()
        else {
          expect(moreOutputs).toHaveTextContent(`+${outputs.length - 3} more`)
          fireEvent.click(moreOutputs!)
          expect(shownOutputs()).toEqual(outputs)
        }
      } else expect(outputs).toEqual([])
      const sockets = recipe.grants_sockets.map((socket) => {
        expect(socketArticles.has(socket.label), socket.label).toBe(true)
        const name = slotName(socket as Pick<Socket, 'kind' | 'label'>)
        return `${socketArticles.get(socket.label)} ${name}${socket.kind === 'augment_socket' ? '' : ' socket'}`
      })
      const adds = row.querySelector('.resources-recipe-row__adds')
      if (sockets.length) expect(adds?.textContent).toBe(`Adds ${sockets.join(', ')}`)
      else expect(adds).toBeNull()
      if (makes && adds)
        expect(makes.compareDocumentPosition(adds) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(
        [...row.querySelectorAll('.resources-recipe-row__makes .resources-hover-anchor')].map(
          (link) => link.textContent,
        ),
      ).toEqual([
        ...recipe.items.map((item) => item.name),
        ...recipe.augments.map((augment) => augment.name),
        ...(choices.length && recipe.upgrades_items.length === 1
          ? [recipe.upgrades_items[0].name]
          : []),
      ])
      expect(adds?.querySelector('.resources-hover-anchor') ?? null).toBeNull()
      expect([...row.querySelectorAll('.cost-line')].map((line) => line.textContent)).toEqual([
        ...recipe.cost.map((line) => `${line.quantity} × ${line.name}`),
        ...(recipe.consumed_outputs
          ? [`${recipe.consumed_outputs} × items this system makes`]
          : []),
      ])
      expect(row.querySelector('.resources-recipe-row__system')).toBeNull()
      if (recipe.cost.length === 0 && recipe.consumed_outputs === null)
        expect(row.querySelector('.resources-recipe-row__costs')).toBeNull()
    },
  )
}

it('opens what a recipe makes and the recipes each from its own line', () => {
  const { container } = render(
    <SourceHoverCard
      source={gallerySourceDetail('craftingSystem', gallerySlug('gallery-forge'), 'Gallery Forge')}
    />,
  )
  const section = container.querySelector('[data-section-key="recipes"]')!
  const recipes = section.querySelector(':scope > .fold__line .fold__control')!
  fireEvent.click(recipes)
  expect(recipes).toHaveAttribute('aria-expanded', 'true')
  const makes = section.querySelector('.resources-recipe-row__makes .fold__control')!
  fireEvent.click(makes)
  expect(makes).toHaveAttribute('aria-expanded', 'true')
  expect(recipes).toHaveAttribute('aria-expanded', 'true')
  fireEvent.click(recipes)
  expect(recipes).toHaveAttribute('aria-expanded', 'false')
  expect(makes).toHaveAttribute('aria-expanded', 'true')
})

it('shows the augment entry name and system separately without inferred makes', () => {
  const entry = augment.crafting[0]
  const { container } = render(
    <RecipeRow recipe={toAugmentSummary(augment as ApiAugment).recipes[0]} owner={null} />,
  )
  expect(container.querySelector('.resources-recipe-row__name')).toHaveTextContent(entry.option)
  expect(container.querySelector('.resources-recipe-row__system')).toHaveTextContent(entry.system)
  expect(container.querySelector('.resources-recipe-row__makes')).toBeNull()
  expect([...container.querySelectorAll('.cost-line')].map((line) => line.textContent)).toEqual(
    entry.cost.map((line) => `${line.quantity} × ${line.name}`),
  )
})

it.each([
  [
    'system',
    openapi.components.schemas.CraftingSystemsDetailResponseRecipesEntry.properties,
    ['yields_ingredient_id'],
  ],
  ['augment', openapi.components.schemas.CraftingRecipe.properties, []],
  [
    'option',
    {
      ...openapi.components.schemas.CraftingRecipe.properties,
      ...openapi.components.schemas.OptionCraftingRecipe.allOf[1].properties,
    },
    [],
  ],
] as const)(
  'accounts for every %s recipe key from the captured document',
  (shape, properties, identityKeys) => {
    const partKeys = Object.values(RECIPE_ROW_PARTS).flatMap((part) =>
      shape === 'system' ? part.systemKeys : part.augmentKeys,
    )
    expect([...partKeys, ...RECIPE_UNSHOWN_KEYS[shape]].sort()).toEqual(
      Object.keys(properties)
        .filter((key) => !identityKeys.some((identityKey) => identityKey === key))
        .sort(),
    )
  },
)

it('opens a captured rule from the expanded crafting system without another request', () => {
  vi.useFakeTimers()
  const source = toCraftingSystem(stone as ApiCraftingSystemDetail)
  const client = new QueryClient()
  client.setQueryData(sourceDetailQueryOptions(source.kind, source.slug).queryKey, source)
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unexpected request'))
  const { container } = render(
    <QueryClientProvider client={client}>
      <HoverCardProvider>
        <SourceHoverCard source={source} />
      </HoverCardProvider>
    </QueryClientProvider>,
  )
  expect(container.querySelector('[data-section-key="recipes"] .resources-hover-anchor')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: `+${stone.recipes.length - 5} more` }))
  const line = stone.recipes
    .flatMap((recipe) => recipe.cost)
    .find((line) => line.kind === 'item_rule')!
  const anchor = container.querySelector<HTMLElement>('.cost-line .resources-hover-anchor')!
  expect(anchor).toHaveTextContent(line.name)
  fireEvent.keyDown(document, { key: 'Tab' })
  act(() => anchor.focus())
  act(() => vi.advanceTimersByTime(120))
  const rule = stone.item_rules.find((rule) => rule.slug === line.slug)!
  const card = screen.getByRole('dialog')
  expect(card.querySelector('.detail-card__name')).toHaveTextContent(rule.name)
  expect(card).toHaveTextContent(`Matches${rule.item_count.toLocaleString('en-US')} items`)
  expect(fetchSpy).not.toHaveBeenCalled()
})
