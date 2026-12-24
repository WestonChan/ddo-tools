import type { MatcherFunction } from '@testing-library/react'
import { factsAsPlainText } from '../components/factsAsPlainText'

export function matchingFacts(...facts: string[]): MatcherFunction {
  const plainText = factsAsPlainText(facts)
  function isDrawnFacts(_: string, element: Element | null): boolean {
    return element?.matches('.separated-facts') === true && element.textContent === plainText
  }
  return Object.assign(isDrawnFacts, { toString: () => `separated facts "${plainText}"` })
}
