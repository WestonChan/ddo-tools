import type { CostLineListEntry } from '../../../../components'
import type { Recipe } from '../../queries/recipes'
import type { ItemDefinitionOwner } from './ItemDefinitionHoverAnchor'
import { resourceCostLines } from './resourceCostLines'
import type { OpenItem } from './useOpenItemFromCard'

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
            name: 'items this system makes',
          },
        ]
      : []),
  ]
}
