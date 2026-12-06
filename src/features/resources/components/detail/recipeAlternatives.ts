import type { Recipe } from '../../queries/recipes'

export interface RecipeAlternative {
  label: string
  recipes: Recipe[]
  positions: number[]
}

export function recipeAlternatives(recipes: readonly Recipe[]): RecipeAlternative[] {
  const alternatives = new Map<string, RecipeAlternative>()
  for (const [position, recipe] of recipes.entries()) {
    const lines = recipe.costLines
      .map(({ kind, slug, quantity }) => JSON.stringify([kind, slug, quantity]))
      .sort()
    const key = JSON.stringify([recipe.systemName, lines, recipe.consumedOutputs ?? 0])
    const group = alternatives.get(key)
    if (group) {
      group.recipes.push(recipe)
      group.positions.push(position)
    } else alternatives.set(key, { label: '', recipes: [recipe], positions: [position] })
  }
  const groups = [...alternatives.values()]
  const systems = new Set(groups.map((group) => group.recipes[0].systemName))
  const labelled = groups.map((group, position) => {
    const recipe = group.recipes[0]
    const others = groups.filter((other) => other !== group)
    const unique = recipe.costLines.filter((line) =>
      others.every((other) =>
        other.recipes[0].costLines.every(
          (candidate) => candidate.kind !== line.kind || candidate.slug !== line.slug,
        ),
      ),
    )
    const label = unique.map((line) => line.name).join(' · ') || `Recipe ${position + 1}`
    const system = systems.size > 1 ? recipe.systemName : null
    return {
      ...group,
      label: system
        ? others.some((other) => other.recipes[0].systemName === system)
          ? `${system} · ${label}`
          : system
        : label,
    }
  })
  return labelled.map((group, position) => ({
    ...group,
    label:
      labelled.filter((other) => other.label === group.label).length > 1
        ? `${group.label} · Recipe ${position + 1}`
        : group.label,
  }))
}
