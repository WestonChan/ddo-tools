import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { ApiCraftingSystemDetail } from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import { render } from '../../../../test/renderWithQueryClient'
import { toCraftingSystem } from '../../queries/sources'
import { RecipeRow } from './RecipeRow'
import { SourceRow } from './SourceRow'
import { recipeCostLines } from './recipeCostLines'

const captures = Object.values(
  import.meta.glob('../../queries/fixtures/crafting-system-*.json', {
    eager: true,
    import: 'default',
  }),
).map((capture) => apiFixture(capture) as ApiCraftingSystemDetail)

afterEach(cleanup)

it.each(captures)(
  'shows every $name recipe cost identically in source rows and system rows',
  (capture) => {
    const source = toCraftingSystem(capture)
    const owner = { kind: 'craftingSystem' as const, slug: source.slug }
    const { container } = render(
      <>
        <ul>
          {source.recipes.map((recipe, index) => (
            <SourceRow
              key={index}
              card={{ cardless: 'noServedDetail' }}
              name={recipe.name}
              costLines={recipeCostLines(recipe, owner)}
            />
          ))}
        </ul>
        <div>
          {source.recipes.map((recipe, index) => (
            <RecipeRow key={index} recipe={recipe} owner={owner} />
          ))}
        </div>
      </>,
    )
    for (const toggle of container.querySelectorAll(
      '.resources-item-source-row > .fold__line .fold__control',
    ))
      fireEvent.click(toggle)
    const sourceRows = container.querySelectorAll('.resources-item-source-row')
    const systemRows = container.querySelectorAll('.resources-recipe-row')
    expect(sourceRows).toHaveLength(capture.recipes.length)
    expect(systemRows).toHaveLength(capture.recipes.length)
    capture.recipes.forEach((recipe, index) => {
      const expected = [
        ...recipe.cost.map((line) => `${line.quantity} × ${line.name}`),
        ...(recipe.consumed_outputs
          ? [`${recipe.consumed_outputs} × items this system makes`]
          : []),
      ]
      const sourceLines = [...sourceRows[index].querySelectorAll('.cost-line')].map(
        (line) => line.textContent,
      )
      const systemLines = [...systemRows[index].querySelectorAll('.cost-line')].map(
        (line) => line.textContent,
      )
      expect(sourceLines).toEqual(expected)
      expect(sourceLines).toEqual(systemLines)
    })
  },
)
