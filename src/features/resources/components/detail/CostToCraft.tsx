import { useId, useLayoutEffect, useMemo, useRef, useState, type JSX, type RefObject } from 'react'
import { CostLineList } from '../../../../components'
import type { CostLine } from '../../../../lib/costLine'
import type { SocketPicksInput } from './socketPicks'
import {
  costLineKey,
  craftingCostTotals,
  FIRST_TOTAL_LINE_COUNT,
  possibleTotalLines,
  type CraftingPickCost,
} from './craftingPickCosts'
import { recipeCostLines } from './recipeCostLines'
import { resourceCostLines } from './resourceCostLines'
import { FoldLine } from './FoldLine'
import type { OpenItem } from './useOpenItemFromCard'

export interface CostToCraftEntry {
  picks: readonly CraftingPickCost[]
  lines: readonly CostLine[]
  input: SocketPicksInput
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
  const radioName = useId()
  const { row, choice, alternatives, index } = pick
  const system = row.socket!.definition.craftingSystem
  const owner = system ? { kind: 'craftingSystem' as const, slug: system.slug } : null
  return (
    <div className="resources-craft-pick">
      <div className="resources-craft-pick-title">
        {row.socket!.displayName} · {choice.name}
      </div>
      {alternatives.length > 1 ? (
        <div
          role="radiogroup"
          className="resources-craft-recipes"
          aria-label={`${row.socket!.displayName} recipes`}
        >
          {alternatives.map((alternative, position) => {
            const recipe = alternative.recipes[0]
            const count = recipeCostLines(recipe, owner).length
            return (
              <label
                key={alternative.positions[0]}
                className={`resources-craft-recipe focus-ring-row focus-ring-proxy focus-ring-proxy--container${position === index ? ' resources-craft-recipe--selected' : ''}`}
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={radioName}
                  value={position}
                  checked={position === index}
                  disabled={input.kind === 'readonly'}
                  onChange={() => {
                    if (input.kind === 'preview')
                      input.chooseRecipe(row.socketKey!, alternative.positions[0])
                  }}
                />
                <span>{alternative.label}</span>
                <span className="resources-craft-recipe-place">
                  {recipe.systemName && `${recipe.systemName} · `}
                  {count} {count === 1 ? 'ingredient' : 'ingredients'}
                </span>
              </label>
            )
          })}
        </div>
      ) : (
        <div className="resources-craft-recipe-place">{alternatives[0].recipes[0].systemName}</div>
      )}
      <div className="resources-craft-recipe-costs">
        {alternatives.map((alternative, position) => {
          const costLines = recipeCostLines(alternative.recipes[0], owner, onOpenItem)
          return (
            <div
              key={alternative.positions[0]}
              className="resources-craft-recipe-cost"
              data-active={position === index}
              inert={position !== index}
              aria-hidden={position !== index}
            >
              {costLines.length ? (
                <CostLineList lines={costLines} hasDetailLines />
              ) : (
                <span>No cost listed</span>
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

export function CostToCraft({ entries }: { entries: readonly CostToCraftEntry[] }): JSX.Element {
  const { picks, lines, input, onOpenItem } = entries[0]
  const [isExpanded, setIsExpanded] = useState(false)
  const hasTotal = picks.filter((pick) => pick.hasCost).length > 1
  const { ingredients, ingredientListRef, heights } = useReservedTotalHeights(
    picks,
    hasTotal && picks.some((pick) => pick.alternatives.length > 1),
  )
  const totalLines = resourceCostLines(lines, null, onOpenItem)
  const moreCount = Math.max(0, lines.length - FIRST_TOTAL_LINE_COUNT)
  return (
    <div className="resources-craft-cost">
      {ingredients.length > 0 && (
        <div ref={ingredientListRef} className="resources-craft-total-reserve" aria-hidden inert>
          <CostLineList lines={resourceCostLines(ingredients, null, onOpenItem)} hasDetailLines />
        </div>
      )}
      {hasTotal && (
        <div className="resources-craft-total">
          <div className="resources-craft-pick-title">Total</div>
          <div style={{ minHeight: heights.first }}>
            <CostLineList lines={totalLines.slice(0, FIRST_TOTAL_LINE_COUNT)} hasDetailLines />
          </div>
          <FoldLine
            className="resources-craft-cost-more"
            isExpanded={isExpanded}
            onToggle={() => setIsExpanded((wasExpanded) => !wasExpanded)}
          >
            {isExpanded
              ? 'Show less'
              : moreCount
                ? `${moreCount} more ${moreCount === 1 ? 'ingredient' : 'ingredients'} and recipes`
                : 'Show recipes'}
          </FoldLine>
          {isExpanded && (moreCount > 0 || heights.rest > 0) && (
            <div style={{ minHeight: heights.rest }}>
              <CostLineList lines={totalLines.slice(FIRST_TOTAL_LINE_COUNT)} hasDetailLines />
            </div>
          )}
        </div>
      )}
      {(!hasTotal || isExpanded) &&
        picks.map((pick) =>
          pick.hasCost ? (
            <CraftingPick key={pick.row.key} pick={pick} input={input} onOpenItem={onOpenItem} />
          ) : (
            <p key={pick.row.key} className="resources-craft-cost-note">
              {pick.row.socket!.displayName} · {pick.choice.name}: No cost listed.
            </p>
          ),
        )}
    </div>
  )
}
