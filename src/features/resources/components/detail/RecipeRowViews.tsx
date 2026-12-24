import type { JSX } from 'react'
import type { Recipe, RecipeOutput } from '../../queries/recipes'
import type { ItemDefinitionOwner } from './ItemDefinitionHoverAnchor'
import type { OpenItem } from './useOpenItemFromCard'
import { CostLineList, SeparatedFacts } from '../../../../components'
import { recipeCostLines } from './recipeCostLines'
import { recipeHeading } from './recipeHeading'
import { slotName } from './slotName'

export interface RecipeRowProps {
  recipe: Recipe
  owner: ItemDefinitionOwner | null
  onOpenItem?: OpenItem
}

export function RecipeHeading({ recipe }: RecipeRowProps): JSX.Element {
  const { facts } = recipeHeading(recipe)
  return (
    <div className="resources-recipe-row__heading">
      <span className="resources-recipe-row__name">{recipe.name}</span>
      {facts.length > 0 && (
        <span className="resources-recipe-row__tier-group">
          <SeparatedFacts facts={facts} />
        </span>
      )}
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
    case 'item':
    case 'augment':
    case 'ingredient':
      return output.name
    case 'setOption': {
      const choices = output.choiceNames.join(' · ')
      if (output.itemName !== null) return `${output.itemName}: ${choices}`
      return output.doesVaryByItem ? `${choices} (varies by item)` : choices
    }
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
        .map(({ socket }) => {
          const name = slotName(socket)
          const slot = socket.kind === 'augment_socket' ? name : `${name} socket`
          return `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${slot}`
        })
        .join(', ')}
    </div>
  )
}

export function RecipeCosts({ recipe, owner, onOpenItem }: RecipeRowProps): JSX.Element | null {
  const lines = recipeCostLines(recipe, owner, onOpenItem)
  if (lines.length === 0) return null
  return (
    <div className="resources-recipe-row__costs">
      <CostLineList lines={lines} />
    </div>
  )
}
