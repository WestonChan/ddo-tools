import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import type { ApiItemDetail } from '../../../../lib/api'
import pendantResponse from '../../queries/fixtures/item-epic-adherents-pendant.json'
import redArmorResponse from '../../queries/fixtures/item-epic-red-dragonscale-armor.json'
import shadowArmorResponse from '../../queries/fixtures/item-flawless-shadow-dragonplate-armor.json'
import cutlassResponse from '../../queries/fixtures/item-brigands-cutlass-level-16-pre-u39.json'
import goldenAgeResponse from '../../queries/fixtures/item-bastard-sword-of-the-golden-age.json'
import { toItem } from '../../queries/items'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'
import { galleryItemBySlug, gallerySlug } from '../../dev/galleryItems'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const captures = [
  pendantResponse,
  redArmorResponse,
  shadowArmorResponse,
  cutlassResponse,
  goldenAgeResponse,
].map(apiFixture)

for (const [variant, Card] of [
  ['pane', ItemDetailCard],
  ['hover', ItemHoverCard],
] as const) {
  it(`gives every distinct crafting price its own row in the ${variant}`, () => {
    const item = galleryItemBySlug(gallerySlug('crafted-alternatives'))
    const source = item.sourcesBeyondQuests[0]
    const { container } = render(
      <Card
        item={{
          ...item,
          sourcesBeyondQuests: [
            {
              ...source,
              recipes: [
                ...source.recipes,
                source.recipes[0],
                { ...source.recipes[0], costLines: [] },
              ],
            },
          ],
        }}
      />,
    )
    const rows = [...container.querySelectorAll('.resources-item-source-row')]
    expect(rows).toHaveLength(3)
    for (const [index, recipe] of source.recipes.entries()) {
      const toggle = rows[index].querySelector('button[aria-expanded="false"]')
      if (toggle) fireEvent.click(toggle)
      expect(
        [...rows[index].querySelectorAll('.cost-line')].map((line) => line.textContent),
      ).toEqual(recipe.costLines.map((line) => `${line.quantity} × ${line.name}`))
    }
    expect(rows[2]).toHaveTextContent('No cost listed')
    expect(container.querySelector('.resources-item-source-cost-alternative')).toBeNull()
  })
  it.each(captures)(
    `shows $name's captured crafting costs or reason in the ${variant}`,
    (capture) => {
      const { container } = render(<Card item={toItem(capture as ApiItemDetail)} />)
      for (const [sourceIndex, source] of capture.sources.entries()) {
        if (source.kind !== 'crafting_system') continue
        const row = container.querySelectorAll('.resources-item-source-row')[sourceIndex]
        expect(row).toBeDefined()
        expect(row.querySelector('.resources-item-source-title')).toHaveTextContent(source.name)
        const recipe = source.recipes[0]
        const expected = recipe
          ? [
              ...recipe.cost.map((line) => `${line.quantity} × ${line.name}`),
              ...(recipe.consumed_outputs
                ? [`${recipe.consumed_outputs} × items this system makes`]
                : []),
            ]
          : []
        if (expected.length > 2) {
          expect(row.querySelector('.cost-line-list')).toBeNull()
          const toggle = row.querySelector('button[aria-expanded="false"]')!
          expect(toggle).toHaveTextContent(`${expected.length} ingredients Show`)
          fireEvent.click(toggle)
        }
        expect([...row.querySelectorAll('.cost-line')].map((line) => line.textContent)).toEqual(
          expected,
        )
        if (source.no_recipe_reason) {
          expect(row.querySelector('.resources-item-source-price')).toHaveTextContent(
            source.no_recipe_reason,
          )
          expect(row.querySelector('.resources-item-source-subline')).toHaveTextContent(
            'Crafted at',
          )
          expect(row.querySelector('.separated-facts__separator')).toBeNull()
        }
        if (source.recipes.length > 1) {
          expect(row.querySelectorAll('.cost-line-list')).toHaveLength(1)
          expect(row.querySelector('select')).toBeNull()
          for (const alternative of source.recipes)
            expect(row).not.toHaveTextContent(alternative.option)
        }
      }
    },
  )
}
