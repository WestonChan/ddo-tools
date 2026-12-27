import { SearchText } from '../../../../components'
import { useId, useRef, useState, type JSX, type RefObject } from 'react'
import { AnchoredMenu, FoldArrow, SeparatedFacts, useClearHoverCards } from '../../../../components'
import { recipeDifferences, type RecipeAlternative } from './recipeAlternatives'

const RECIPE_LIST_WIDTH_PX = 360

export function RecipeCount({ index, count }: { index: number; count: number }): JSX.Element {
  return (
    <span className="resources-recipe-count">
      <SearchText text={`Recipe ${index + 1} `} />
      <span className="resources-recipe-count__total">
        <SearchText text={`of ${count}`} />
      </span>
    </span>
  )
}

export function RecipePicker({
  alternatives,
  index,
  slotName,
  titleLineRef,
  onChoose,
}: {
  alternatives: readonly RecipeAlternative[]
  index: number
  slotName: string
  titleLineRef: RefObject<HTMLElement | null>
  onChoose: (alternative: RecipeAlternative) => void
}): JSX.Element {
  const listId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const clearHoverCards = useClearHoverCards()
  const count = alternatives.length
  const differences = recipeDifferences(alternatives)
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`btn-ghost-sm resources-recipe-button${isOpen ? ' resources-recipe-button--open' : ''}`}
        aria-label={`Recipe ${index + 1} of ${count}, ${slotName}`}
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        onClick={() => {
          clearHoverCards()
          setIsOpen((wasOpen) => !wasOpen)
        }}
      >
        <span className="resources-recipe-button__text">
          <span className="resources-recipe-button__widest-text" aria-hidden>
            <RecipeCount index={count - 1} count={count} />
          </span>
          <RecipeCount index={index} count={count} />
        </span>
        <FoldArrow isExpanded={isOpen} />
      </button>
      {isOpen && (
        <AnchoredMenu
          id={listId}
          anchorRef={buttonRef}
          endAlignedWithinRef={titleLineRef}
          placement="below"
          widthPx={RECIPE_LIST_WIDTH_PX}
          label={`${slotName} recipes`}
          className="combobox-menu"
          onClose={() => setIsOpen(false)}
        >
          <div className="resources-recipe-options">
            {alternatives.map((alternative, position) => (
              <button
                key={alternative.positions[0]}
                type="button"
                className={`anchored-menu-row resources-recipe-option focus-ring-proxy${position === index ? ' anchored-menu-row--selected' : ''}`}
                aria-current={position === index || undefined}
                onClick={() => {
                  onChoose(alternative)
                  setIsOpen(false)
                  buttonRef.current?.focus()
                }}
              >
                <span className="resources-recipe-option__number">Recipe {position + 1}</span>{' '}
                <span className="resources-recipe-option__difference">
                  <SeparatedFacts facts={differences[position]} />
                </span>
              </button>
            ))}
          </div>
        </AnchoredMenu>
      )}
    </>
  )
}
