import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type JSX,
  type RefObject,
} from 'react'
import { SearchText, CostLineList, Fold } from '../../../../components'
import { costLineKey, type CostLine } from '../../../../lib/costLine'
import type { SocketPicksInput } from './socketPicks'
import {
  craftingCostTotals,
  FIRST_TOTAL_LINE_COUNT,
  possibleTotalLines,
  type CraftingPickCost,
} from './craftingPickCosts'
import { recipeCostLines } from './recipeCostLines'
import { resourceCostLines } from './resourceCostLines'
import { ReferenceName } from './ReferenceName'
import { effectRowCard } from './effectRowCard'
import { RecipeCount, RecipePicker } from './RecipePicker'
import type { OpenItem } from './useOpenItemFromCard'

export interface CostToCraftEntry {
  picks: readonly CraftingPickCost[]
  lines: readonly CostLine[]
  input: SocketPicksInput
  totalExpansion: ComponentProps<typeof Fold>['expansion']
  onOpenItem?: OpenItem
}

function CraftingPick({
  pick,
  input,
  onOpenItem,
}: {
  pick: CraftingPickCost
  input: SocketPicksInput
  onOpenItem?: OpenItem
}): JSX.Element {
  const titleLineRef = useRef<HTMLDivElement>(null)
  const { row, alternatives, index } = pick
  const { definition, displayName, groupHeading } = row.socket!
  const system = definition.craftingSystem
  const owner = system ? { kind: 'craftingSystem' as const, slug: system.slug } : null
  const hasPlaceBeyondHeading = alternatives.some(({ recipes }) => {
    const place = recipes[0].systemName
    return place !== null && place !== groupHeading
  })
  return (
    <div className="resources-craft-pick">
      <div className="section-label">
        <SearchText text={displayName} />
      </div>
      <div ref={titleLineRef} className="resources-craft-pick-line">
        <span className="resources-craft-pick-title">
          <ReferenceName card={effectRowCard(row)!} hasInlineText>
            {row.name}
          </ReferenceName>
        </span>
        {alternatives.length > 1 &&
          (input.kind === 'preview' ? (
            <RecipePicker
              alternatives={alternatives}
              index={index}
              slotName={displayName}
              titleLineRef={titleLineRef}
              onChoose={({ positions }) => input.chooseRecipe(row.socketKey!, positions[0])}
            />
          ) : (
            <RecipeCount index={index} count={alternatives.length} />
          ))}
      </div>
      <div className="resources-craft-recipe-costs">
        {alternatives.map((alternative, position) => {
          const recipe = alternative.recipes[0]
          const costLines = recipeCostLines(recipe, owner, onOpenItem)
          return (
            <div
              key={alternative.positions[0]}
              className="resources-craft-recipe-cost"
              data-active={position === index}
              inert={position !== index}
              aria-hidden={position !== index}
            >
              {hasPlaceBeyondHeading && (
                <div className="resources-craft-recipe-place">
                  <SearchText text={recipe.systemName} />
                </div>
              )}
              {costLines.length ? (
                <CostLineList lines={costLines} hasDetailLines />
              ) : (
                <span>
                  <SearchText text="No cost listed" />
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

interface TotalHeights {
  first: number
  rest: number
}

function useReservedTotalHeights(
  picks: readonly CraftingPickCost[],
  isReserveNeeded: boolean,
): {
  ingredients: readonly CostLine[]
  ingredientListRef: RefObject<HTMLDivElement | null>
  heights: TotalHeights
} {
  const ingredientListRef = useRef<HTMLDivElement>(null)
  const [heights, setHeights] = useState<TotalHeights>({ first: 0, rest: 0 })
  const { ingredients, possibleLines } = useMemo(
    () => ({
      ingredients: isReserveNeeded
        ? craftingCostTotals(
            picks.flatMap(({ alternatives }) =>
              alternatives.map(({ recipes }) => recipes[0].costLines),
            ),
          )
        : [],
      possibleLines: isReserveNeeded ? possibleTotalLines(picks) : null,
    }),
    [picks, isReserveNeeded],
  )
  useLayoutEffect(() => {
    const ingredientList = ingredientListRef.current?.querySelector('.cost-line-list')
    if (!ingredientList) return
    function reserveTallestChoice(): void {
      const gap = Number.parseFloat(getComputedStyle(ingredientList!).rowGap) || 0
      const heightByKey = new Map(
        [...ingredientList!.querySelectorAll('.cost-line')].map((line, index) => [
          costLineKey(ingredients[index]),
          Math.max(...[...line.children].map((cell) => cell.getBoundingClientRect().height)),
        ]),
      )
      const stackedHeight = (lineHeights: readonly number[]): number =>
        lineHeights.reduce((sum, height) => sum + height, 0) +
        Math.max(0, lineHeights.length - 1) * gap
      const tallestList = (lists: readonly string[][]): number =>
        Math.max(...lists.map((keys) => stackedHeight(keys.map((key) => heightByKey.get(key)!))))
      const tallestFirst = [...heightByKey.values()].sort((left, right) => right - left)
      const next = possibleLines
        ? { first: tallestList(possibleLines.first), rest: tallestList(possibleLines.rest) }
        : {
            first: stackedHeight(tallestFirst.slice(0, FIRST_TOTAL_LINE_COUNT)),
            rest: stackedHeight(tallestFirst.slice(0, -FIRST_TOTAL_LINE_COUNT)),
          }
      setHeights((previous) =>
        previous.first === next.first && previous.rest === next.rest ? previous : next,
      )
    }
    reserveTallestChoice()
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(reserveTallestChoice)
    observer?.observe(ingredientList)
    return () => observer?.disconnect()
  }, [ingredients, possibleLines])
  return {
    ingredients,
    ingredientListRef,
    heights: isReserveNeeded ? heights : { first: 0, rest: 0 },
  }
}

function CraftingPicks({
  picks,
  input,
  onOpenItem,
}: Pick<CostToCraftEntry, 'picks' | 'input' | 'onOpenItem'>): JSX.Element {
  return (
    <div className="resources-craft-picks">
      {picks.map((pick) =>
        pick.hasCost ? (
          <CraftingPick key={pick.row.key} pick={pick} input={input} onOpenItem={onOpenItem} />
        ) : (
          <p key={pick.row.key} className="resources-craft-cost-note">
            <SearchText text={pick.row.socket!.displayName} />,{' '}
            <SearchText text={pick.choice.name} />:{' '}
            <SearchText text={pick.noRecipeReason ?? 'No cost listed.'} />
          </p>
        ),
      )}
    </div>
  )
}

export function CostToCraft({ entries }: { entries: readonly CostToCraftEntry[] }): JSX.Element {
  const { picks, lines, input, totalExpansion, onOpenItem } = entries[0]
  const hasTotal = picks.filter((pick) => pick.hasCost).length > 1
  const { ingredients, ingredientListRef, heights } = useReservedTotalHeights(
    picks,
    hasTotal && picks.some((pick) => pick.alternatives.length > 1),
  )
  const totalLines = resourceCostLines(lines, null, onOpenItem)
  const moreCount = Math.max(0, lines.length - FIRST_TOTAL_LINE_COUNT)
  const craftingPicks = <CraftingPicks picks={picks} input={input} onOpenItem={onOpenItem} />
  return (
    <div className="resources-craft-cost">
      {ingredients.length > 0 && (
        <div ref={ingredientListRef} className="resources-craft-total-reserve" aria-hidden inert>
          <CostLineList lines={resourceCostLines(ingredients, null, onOpenItem)} hasDetailLines />
        </div>
      )}
      {hasTotal ? (
        <Fold
          className="resources-craft-total"
          expansion={totalExpansion}
          closedLabel={
            moreCount
              ? `${moreCount} more ${moreCount === 1 ? 'ingredient' : 'ingredients'} and recipes`
              : 'Show recipes'
          }
          first={
            <>
              <div className="resources-craft-pick-title">
                <SearchText text="Total" />
              </div>
              <div className="resources-craft-total-lines" style={{ minHeight: heights.first }}>
                <CostLineList lines={totalLines.slice(0, FIRST_TOTAL_LINE_COUNT)} hasDetailLines />
              </div>
            </>
          }
          rest={
            <>
              {(moreCount > 0 || heights.rest > 0) && (
                <div className="resources-craft-total-lines" style={{ minHeight: heights.rest }}>
                  <CostLineList lines={totalLines.slice(FIRST_TOTAL_LINE_COUNT)} hasDetailLines />
                </div>
              )}
              {craftingPicks}
            </>
          }
        />
      ) : (
        craftingPicks
      )}
    </div>
  )
}
