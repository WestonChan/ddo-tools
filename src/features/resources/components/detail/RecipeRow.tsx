import type { JSX } from 'react'
import { RECIPE_ROW_PARTS } from './recipeRowParts'
import type { RecipeRowProps } from './RecipeRowViews'

export function RecipeRow(props: RecipeRowProps): JSX.Element {
  return (
    <div className="resources-hover-row hover-card-row resources-recipe-row">
      {Object.entries(RECIPE_ROW_PARTS).map(([key, { View }]) => (
        <View key={key} {...props} />
      ))}
    </div>
  )
}
