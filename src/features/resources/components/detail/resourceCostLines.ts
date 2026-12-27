import { searchRanges } from '../../../../lib/searchWords'
import { createElement } from 'react'
import type { CostLineListEntry } from '../../../../components'
import type { CostLine } from '../../../../lib/costLine'
import type { ItemDefinitionOwner } from './ItemDefinitionHoverAnchor'
import { ResourceCostLineName } from './ResourceCostLineName'
import type { OpenItem } from './useOpenItemFromCard'

export type ResourceCostLine = CostLineListEntry & ({ name: string } | { nameText: string })

export function hasMatchingCost(
  lines: readonly ResourceCostLine[],
  words: readonly string[],
): boolean {
  return (
    words.length > 0 &&
    lines.some(
      (line) => searchRanges('nameText' in line ? line.nameText : line.name, words).length > 0,
    )
  )
}

export function resourceCostLines(
  costs: readonly CostLine[],
  owner: ItemDefinitionOwner | null,
  onOpenItem?: OpenItem,
): ResourceCostLine[] {
  return costs.map((line, index) => ({
    key: index,
    quantity: line.quantity,
    nameText: line.name,
    name: createElement(ResourceCostLineName, { line, owner, onOpenItem }),
  }))
}
