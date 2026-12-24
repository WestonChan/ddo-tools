import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { factsAsPlainText } from './factsAsPlainText'
import { SeparatedFacts } from './SeparatedFacts'

const FACTS = ['Khyber', '18 Paladin / 2 Rogue', 'Half Elf', 'Life 3', '7 past lives']

describe('SeparatedFacts', () => {
  it.each([0, 1, 2, 3, 4, 5])('reads as the plain form of the same %i facts', (factCount) => {
    const facts = FACTS.slice(0, factCount)
    const factsWithAbsentOnes = facts.flatMap((fact) => [null, fact, undefined, '', false as const])
    for (const isOneLine of [false, true]) {
      const { container, unmount } = render(
        <SeparatedFacts facts={factsWithAbsentOnes} isOneLine={isOneLine} />,
      )
      expect(container.textContent).toBe(facts.join(', '))
      expect(container.textContent).toBe(factsAsPlainText(factsWithAbsentOnes))
      expect(container.childElementCount).toBe(factCount === 0 ? 0 : 1)
      expect(container.querySelectorAll('.separated-facts__separator')).toHaveLength(
        Math.max(0, factCount - 1),
      )
      unmount()
    }
  })

  it('keeps a fact that is an element, and one that is the number zero', () => {
    const { container } = render(<SeparatedFacts facts={[0, <b key="race">Half Elf</b>]} />)
    expect(container.textContent).toBe('0, Half Elf')
    expect(container.querySelector('b')).toHaveTextContent('Half Elf')
  })

  it('ends with a comma only when more facts follow on another line', () => {
    for (const isOneLine of [false, true]) {
      const { container, unmount } = render(
        <SeparatedFacts
          facts={[null, 'Khyber', 'Half Elf', '']}
          isOneLine={isOneLine}
          isContinued
        />,
      )
      expect(container.textContent).toBe('Khyber, Half Elf, ')
      expect(container.querySelectorAll('.separated-facts__separator')).toHaveLength(1)
      unmount()
    }
    expect(render(<SeparatedFacts facts={[]} isContinued />).container.textContent).toBe('')
  })

  it('takes no element in the plain form and no separator from a caller', () => {
    // @ts-expect-error a drawn element has no plain text
    expect(factsAsPlainText([<b key="race">Half Elf</b>])).not.toBe('Half Elf')
    const { container } = render(
      // @ts-expect-error the separator is not a caller's choice
      <SeparatedFacts facts={['Khyber', 'Half Elf']} separator="/" />,
    )
    expect(container.textContent).toBe('Khyber, Half Elf')
  })
})
