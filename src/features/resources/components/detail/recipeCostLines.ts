import type { CostLineListEntry } from '../../../../components'
import type { Recipe } from '../../queries/recipes'
import type { ItemDefinitionOwner } from './ItemDefinitionHoverAnchor'
import { resourceCostLines } from './resourceCostLines'
import type { OpenItem } from './useOpenItemFromCard'

export const CONSUMED_OUTPUTS_NAME = 'items this system makes'

export function recipeCostLines(
  recipe: Recipe,
  owner: ItemDefinitionOwner | null,
  onOpenItem?: OpenItem,
): CostLineListEntry[] {
  return [
    ...resourceCostLines(recipe.costLines, owner, onOpenItem),
    ...(recipe.consumedOutputs
      ? [
          {
            key: 'consumed-outputs',
            quantity: recipe.consumedOutputs,
            name: CONSUMED_OUTPUTS_NAME,
          },
        ]
      : []),
  ]
}
