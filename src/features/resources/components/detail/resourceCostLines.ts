import { createElement } from 'react'
import type { CostLineListEntry } from '../../../../components'
import type { CostLine } from '../../../../lib/costLine'
import type { ItemDefinitionOwner } from './ItemDefinitionHoverAnchor'
import { ResourceCostLineName } from './ResourceCostLineName'
import type { OpenItem } from './useOpenItemFromCard'

export function resourceCostLines(
  costs: readonly CostLine[],
  owner: ItemDefinitionOwner | null,
  onOpenItem?: OpenItem,
  words?: readonly string[],
): CostLineListEntry[] {
  return costs.map((line, index) => ({
    key: index,
    quantity: line.quantity,
    name: createElement(ResourceCostLineName, { line, owner, onOpenItem, words }),
  }))
}
