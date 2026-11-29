import type { JSX } from 'react'
import type { Recipe, RecipeOutput } from '../../queries/recipes'
import type { ItemDefinitionOwner } from './ItemDefinitionHoverAnchor'
import type { OpenItem } from './useOpenItemFromCard'
import { CostLineList } from '../../../../components'
import { ResourceCostLineName } from './ResourceCostLineList'
import { recipeHeading } from './recipeHeading'
import { titleCasedSlotLabel } from './titleCasedSlotLabel'

export interface RecipeRowProps {
  recipe: Recipe
  owner: ItemDefinitionOwner | null
  onOpenItem?: OpenItem
}

export function RecipeHeading({ recipe }: RecipeRowProps): JSX.Element {
  const { text } = recipeHeading(recipe)
  return (
    <div className="resources-recipe-row__heading">
      <span className="resources-recipe-row__name">{recipe.name}</span>
      {text && <span className="resources-recipe-row__tier-step">{text}</span>}
    </div>
  )
}

export function RecipeSystem({ recipe }: RecipeRowProps): JSX.Element | null {
  return recipe.systemName === null ? null : (
    <div className="resources-recipe-row__system">{recipe.systemName}</div>
  )
}

function recipeOutputLabel(output: Exclude<RecipeOutput, { kind: 'socket' }>): string {
  switch (output.kind) {
    case 'augment':
    case 'ingredient':
      return output.name
    case 'setOption':
      return `${output.setName}: ${output.name}`
  }
}

export function RecipeMakes({ recipe }: RecipeRowProps): JSX.Element | null {
  const outputs = recipe.outputs.filter((output) => output.kind !== 'socket')
  return outputs.length === 0 ? null : (
    <div className="resources-recipe-row__makes">
      <span>Makes </span>
      {outputs.map(recipeOutputLabel).join(' · ')}
    </div>
  )
}

export function RecipeAdds({ recipe }: RecipeRowProps): JSX.Element | null {
  const sockets = recipe.outputs.filter((output) => output.kind === 'socket')
  return sockets.length === 0 ? null : (
    <div className="resources-recipe-row__adds">
      <span>Adds </span>
      {sockets
        .map((socket) => {
          const label = titleCasedSlotLabel(socket.label)
          return `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label} socket`
        })
        .join(' · ')}
    </div>
  )
}

export function RecipeCosts({ recipe, owner, onOpenItem }: RecipeRowProps): JSX.Element | null {
  const costs = [...recipe.ownCostLines, ...recipe.stepCostLines]
  if (costs.length === 0 && !recipe.consumedOutputs) return null
  return (
    <div className="resources-recipe-row__costs">
      <CostLineList
        lines={[
          ...costs.map((line, index) => ({
            key: index,
            quantity: line.quantity,
            name: <ResourceCostLineName line={line} owner={owner} onOpenItem={onOpenItem} />,
          })),
          ...(recipe.consumedOutputs
            ? [
                {
                  key: 'consumed-outputs',
                  quantity: recipe.consumedOutputs,
                  name: 'items this system makes',
                },
              ]
            : []),
        ]}
      />
    </div>
  )
}
