import { useState, type JSX } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { createCostLine, type CostLine } from '../../../../lib/costLine'
import type { EffectRow } from './effectRows'
import type { SocketPicksInput } from './socketPicks'
import { craftingPickCosts } from './craftingPickCosts'
import { recipeCostLines } from './recipeCostLines'
import { resourceCostLines } from './resourceCostLines'
import { SourceRow } from './SourceRow'
import type { OpenItem } from './useOpenItemFromCard'

export interface CostToCraftEntry {
  rows: readonly EffectRow[]
  input: SocketPicksInput
  onOpenItem?: OpenItem
}

function costLineTotals(groups: readonly (readonly CostLine[])[]): CostLine[] {
  const totals = new Map<string, CostLine>()
  for (const lines of groups)
    for (const line of lines) {
      const key = JSON.stringify([line.kind, line.slug])
      totals.set(
        key,
        createCostLine(
          line.kind,
          line.slug,
          line.name,
          (totals.get(key)?.quantity ?? 0) + line.quantity,
        ),
      )
    }
  return [...totals.values()].sort(
    (left, right) => right.quantity - left.quantity || left.name.localeCompare(right.name),
  )
}

export function CostToCraft({ entries }: { entries: readonly CostToCraftEntry[] }): JSX.Element {
  const { rows, input, onOpenItem } = entries[0]
  const [isExpanded, setIsExpanded] = useState(false)
  const picks = craftingPickCosts(rows, input.picks)
  const costed = picks.filter((pick) =>
    pick.alternatives.some((alternative) => alternative.recipes[0].costLines.length > 0),
  )
  const lines = costLineTotals(
    costed.map((pick) => pick.alternatives[pick.index].recipes[0].costLines),
  )
  const reservedLines = costLineTotals(
    costed.map((pick) => {
      const maximums = new Map<string, CostLine>()
      for (const alternative of pick.alternatives)
        for (const line of costLineTotals([alternative.recipes[0].costLines])) {
          const key = JSON.stringify([line.kind, line.slug])
          if ((maximums.get(key)?.quantity ?? -Infinity) < line.quantity) maximums.set(key, line)
        }
      return [...maximums.values()]
    }),
  )
  return (
    <div className="resources-craft-cost">
      <button
        type="button"
        className="resources-craft-cost-toggle focus-ring-proxy"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((wasExpanded) => !wasExpanded)}
      >
        {isExpanded ? (
          <ChevronDown size={16} aria-hidden />
        ) : (
          <ChevronRight size={16} aria-hidden />
        )}
        <strong>Cost to craft</strong>
        <span>
          {picks.length} {picks.length === 1 ? 'pick' : 'picks'} · {lines.length}{' '}
          {lines.length === 1 ? 'ingredient' : 'ingredients'}
        </span>
        <span className="resources-craft-cost-action">{isExpanded ? 'Hide' : 'Show'}</span>
      </button>
      {isExpanded && (
        <div className="resources-craft-cost-body">
          <ul className="resources-item-source-list">
            {costed.map(({ row, choice, alternatives, index }) => {
              const recipe = alternatives[index].recipes[0]
              const system = row.socket!.definition.craftingSystem
              const owner = system ? { kind: 'craftingSystem' as const, slug: system.slug } : null
              return (
                <SourceRow
                  key={row.key}
                  title={recipe.systemName ?? choice.name}
                  fact={`${row.socket!.displayName} · ${choice.name}`}
                  details={recipe.recipeGroup}
                  costAlternatives={alternatives.map((alternative) =>
                    recipeCostLines(alternative.recipes[0], owner, onOpenItem),
                  )}
                  canFoldCosts={false}
                  costSelection={{
                    labels: alternatives.map((alternative) => alternative.label),
                    index,
                    onSelect:
                      input.kind === 'preview'
                        ? (next) =>
                            input.chooseRecipe(row.socketKey!, alternatives[next].positions[0])
                        : undefined,
                  }}
                />
              )
            })}
            {costed.length > 0 && (
              <SourceRow
                title="Total"
                fact={`all ${costed.length} ${costed.length === 1 ? 'pick' : 'picks'}`}
                costAlternatives={[resourceCostLines(lines, null, onOpenItem)]}
                canFoldCosts={false}
                reservedCostLines={resourceCostLines(reservedLines, null, onOpenItem)}
              />
            )}
          </ul>
          {picks
            .filter((pick) => !costed.includes(pick))
            .map(({ row, choice }) => (
              <p key={row.key} className="resources-craft-cost-note">
                {row.socket!.displayName} · {choice.name}: No cost listed.
              </p>
            ))}
        </div>
      )}
    </div>
  )
}
