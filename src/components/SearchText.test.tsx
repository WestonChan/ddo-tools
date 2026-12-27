import { it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { SearchText } from './SearchText'

it('keeps both sides of a split match in their owners and preserves spaces', () => {
  const text = " Titan's Titan’s Banana "
  const props = { text, words: ['titans', 'ana'] }
  const { container } = render(
    <>
      <SearchText {...props} end={4} />
      <a href="#item">
        <SearchText {...props} start={4} />
      </a>
    </>,
  )
  expect(container.textContent).toBe(text)
  expect(container.querySelector('a')).toHaveAttribute('href', '#item')
  expect(Array.from(container.querySelectorAll('mark'), (node) => node.textContent)).toEqual([
    'Tit',
    "an's",
    'Titan’s',
    'anana',
  ])
})
