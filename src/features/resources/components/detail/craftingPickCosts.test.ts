import { describe, expect, it } from 'vitest'
import { createCostLine, type CostLine } from '../../../../lib/costLine'
import {
  gallerySlug,
  GALLERY_SEVERAL_RECIPES_ITEM,
  GALLERY_SEVERAL_RECIPES_PICKS,
} from '../../dev/galleryItems'
import {
  costLineKey,
  craftingCostTotals,
  craftingPickCosts,
  possibleTotalLines,
  type CraftingPickCost,
} from './craftingPickCosts'
import { itemSlotRows } from './effectRows'

const severalRecipePicks = craftingPickCosts(
  itemSlotRows(GALLERY_SEVERAL_RECIPES_ITEM, GALLERY_SEVERAL_RECIPES_PICKS),
  GALLERY_SEVERAL_RECIPES_PICKS,
)

function pickWithRecipes(costs: readonly Record<string, number>[]): CraftingPickCost {
  const template = severalRecipePicks[0]
  return {
    ...template,
    alternatives: costs.map((cost, position) => ({
      label: `Recipe ${position + 1}`,
      positions: [position],
      recipes: [
        {
          ...template.alternatives[0].recipes[0],
          costLines: Object.entries(cost).map(([name, quantity]) =>
            createCostLine('ingredient', gallerySlug(name), name, quantity),
          ),
        },
      ],
    })),
  }
}

function keysOf(lines: readonly CostLine[]): string[] {
  return lines.map(costLineKey)
}

function keysNamed(names: readonly string[]): string[] {
  return names.map((name) => costLineKey(createCostLine('ingredient', gallerySlug(name), name, 1)))
}

describe('possibleTotalLines', () => {
  it('lists the first five and the rest of every recipe choice’s Total and nothing else', () => {
    const totals = [0, 1].flatMap((first) =>
      [0, 1].flatMap((second) =>
        [0, 1].map((third) =>
          craftingCostTotals(
            [first, second, third].map(
              (recipe, pick) => severalRecipePicks[pick].alternatives[recipe].recipes[0].costLines,
            ),
          ),
        ),
      ),
    )
    for (const total of totals) expect(total).toHaveLength(9)
    const possible = possibleTotalLines(severalRecipePicks)!
    const asSet = (lists: string[][]): Set<string> => new Set(lists.map((list) => list.join()))
    expect(asSet(possible.first)).toEqual(asSet(totals.map((total) => keysOf(total.slice(0, 5)))))
    expect(asSet(possible.rest)).toEqual(asSet(totals.map((total) => keysOf(total.slice(5)))))
    expect(possible.first).toHaveLength(asSet(possible.first).size)
    expect(possible.rest).toHaveLength(asSet(possible.rest).size)
  })

  it('sums an ingredient two picks share once, which can lift it into the first five', () => {
    const possible = possibleTotalLines([
      pickWithRecipes([{ a: 9, b: 8, c: 7, shared: 4 }]),
      pickWithRecipes([{ d: 6, e: 5, shared: 4 }]),
    ])
    expect(possible).toEqual({
      first: [keysNamed(['a', 'b', 'shared', 'c', 'd'])],
      rest: [keysNamed(['e'])],
    })
  })

  it('counts a pick or a recipe without a cost as one choice that adds no lines', () => {
    const possible = possibleTotalLines([
      pickWithRecipes([]),
      pickWithRecipes([{}, { a: 2 }]),
      pickWithRecipes([{ b: 1 }]),
    ])
    expect(possible).toEqual({ first: [keysNamed(['b']), keysNamed(['a', 'b'])], rest: [[]] })
  })

  it('lists exactly 1,024 choices and refuses one more pick', () => {
    const picks = Array.from({ length: 10 }, (_, index) =>
      pickWithRecipes([{ [`left-${index}`]: 1 }, { [`right-${index}`]: 2 }]),
    )
    expect(possibleTotalLines(picks)).not.toBeNull()
    expect(possibleTotalLines([...picks, pickWithRecipes([{ a: 1 }, { b: 1 }])])).toBeNull()
  })
})
