import { ReferenceName } from './ReferenceName'
import type { JSX, ReactNode } from 'react'
import type { Recipe, RecipeOutput } from '../../queries/recipes'
import type { ItemDefinitionOwner, NameCard } from './cardReferences'
import type { OpenItem } from './useOpenItemFromCard'
import {
  SearchText,
  CostLineList,
  Fold,
  foldedCountLabel,
  SeparatedFacts,
} from '../../../../components'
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
      <span className="resources-recipe-row__name">
        <SearchText text={recipe.name} />
      </span>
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
    <div className="resources-recipe-row__system">
      <SearchText text={recipe.systemName} />
    </div>
  )
}

const VISIBLE_OUTPUT_COUNT = 3

interface RecipeOutputGroup {
  heading: ReactNode
  names: readonly ReactNode[]
}

function recipeOutputGroups(
  outputs: readonly RecipeOutput[],
  onOpenItem?: OpenItem,
): RecipeOutputGroup[] {
  const names = outputs.flatMap((output) => {
    if (output.kind === 'setOption' || output.kind === 'socket') return []
    const card: NameCard =
      output.kind === 'ingredient'
        ? { cardless: 'noServedDetail' }
        : output.kind === 'item'
          ? { kind: output.kind, slug: output.slug, onOpenItem }
          : { kind: output.kind, slug: output.slug }
    return [
      <ReferenceName card={card} hasInlineText>
        {output.name}
      </ReferenceName>,
    ]
  })
  const choices = outputs.flatMap((output): RecipeOutputGroup[] =>
    output.kind === 'setOption'
      ? [
          {
            heading: output.item ? (
              <ReferenceName
                card={{ kind: 'item', slug: output.item.slug, onOpenItem }}
                hasInlineText
              >
                {output.item.name}
              </ReferenceName>
            ) : output.doesVaryByItem ? (
              <SearchText text="(varies by item)" />
            ) : null,
            names: output.choiceNames.map((name) => (
              <ReferenceName card={{ cardless: 'fixedOption' }} hasInlineText>
                {name}
              </ReferenceName>
            )),
          },
        ]
      : [],
  )
  return [...(names.length > 0 ? [{ heading: null, names }] : []), ...choices]
}

function RecipeOutputNames({ names }: { names: readonly ReactNode[] }): JSX.Element {
  return (
    <ul>
      {names.map((name, index) => (
        <li key={index}>{name}</li>
      ))}
    </ul>
  )
}

export function RecipeMakes({ recipe, onOpenItem }: RecipeRowProps): JSX.Element | null {
  const groups = recipeOutputGroups(recipe.outputs, onOpenItem)
  return groups.length === 0 ? null : (
    <div className="resources-recipe-row__makes">
      <span>
        <SearchText text="Makes " />
      </span>
      <div className="resources-recipe-row__outputs">
        {groups.map(({ heading, names }, index) => (
          <Fold
            key={index}
            closedLabel={foldedCountLabel(names.length - VISIBLE_OUTPUT_COUNT)}
            first={
              <>
                {heading !== null && (
                  <div className="resources-recipe-row__choices-heading">{heading}</div>
                )}
                <RecipeOutputNames names={names.slice(0, VISIBLE_OUTPUT_COUNT)} />
              </>
            }
            rest={
              names.length > VISIBLE_OUTPUT_COUNT && (
                <RecipeOutputNames names={names.slice(VISIBLE_OUTPUT_COUNT)} />
              )
            }
          />
        ))}
      </div>
    </div>
  )
}

export function RecipeAdds({ recipe }: RecipeRowProps): JSX.Element | null {
  const sockets = recipe.outputs.filter((output) => output.kind === 'socket')
  return sockets.length === 0 ? null : (
    <div className="resources-recipe-row__adds">
      <span>
        <SearchText text="Adds " />
      </span>
      <SearchText
        text={sockets
          .map(({ socket }) => {
            const name = slotName(socket)
            const slot = socket.kind === 'augment_socket' ? name : `${name} socket`
            return `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${slot}`
          })
          .join(', ')}
      />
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
