import type { MatcherFunction } from '@testing-library/react'
import { factsAsPlainText } from '../components/factsAsPlainText'

export function matchingFacts(...facts: string[]): MatcherFunction {
  const plainText = factsAsPlainText(facts)
  return (_, element) =>
    element?.matches('.separated-facts') === true && element.textContent === plainText
}
