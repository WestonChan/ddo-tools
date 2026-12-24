type AbsentFact = null | undefined | boolean | ''

export function presentFacts<Fact>(facts: readonly Fact[]): Exclude<Fact, AbsentFact>[] {
  return facts.filter(
    (fact): fact is Exclude<Fact, AbsentFact> =>
      fact !== null && fact !== undefined && typeof fact !== 'boolean' && fact !== '',
  )
}

export function factsAsPlainText(facts: readonly (string | null | undefined | false)[]): string {
  return presentFacts(facts).join(', ')
}
