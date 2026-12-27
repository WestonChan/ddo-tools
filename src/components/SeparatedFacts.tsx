import { SearchText } from './SearchText'
import { Fragment, type JSX, type ReactNode } from 'react'
import { presentFacts } from './factsAsPlainText'
import { HiddenComma } from './HiddenComma'
import './SeparatedFacts.css'

interface SeparatedFactsProps {
  facts: readonly ReactNode[]
  isOneLine?: boolean
  isContinued?: boolean
}

export function SeparatedFacts({
  facts,
  isOneLine = false,
  isContinued = false,
}: SeparatedFactsProps): JSX.Element | null {
  const factsToShow = presentFacts(facts)
  if (factsToShow.length === 0) return null
  return (
    <span className={`separated-facts${isOneLine ? ' separated-facts--one-line' : ''}`}>
      {factsToShow.map((fact, factIndex) => (
        <Fragment key={factIndex}>
          {factIndex > 0 && (
            <span className="separated-facts__separator">
              <HiddenComma />
            </span>
          )}
          <SearchText text={fact} />
        </Fragment>
      ))}
      {isContinued && <HiddenComma />}
    </span>
  )
}
