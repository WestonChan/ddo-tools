import type { ComponentProps, JSX } from 'react'
import { SearchText } from '../SearchText'
import { useSearchWords } from '../cardSearch'
import { createHoverCard, HINT_OPEN_DELAY_MS, useHoverCard } from './HoverCard'

export function HintMark({
  text,
  hasTabStop = false,
  ...attributes
}: Omit<ComponentProps<'span'>, 'onClick'> & {
  text: string
  hasTabStop?: boolean
}): JSX.Element {
  const words = useSearchWords()
  const { isOpen, nameProps, keyboardProps } = useHoverCard(
    createHoverCard({
      kind: 'hint',
      delayMs: HINT_OPEN_DELAY_MS,
      render: () => (words.length ? <SearchText text={text} words={words} /> : text),
    }),
  )
  return (
    <span
      {...attributes}
      {...(hasTabStop && {
        ...keyboardProps,
        role: 'button',
        tabIndex: 0,
        'aria-expanded': isOpen,
      })}
      {...nameProps}
    />
  )
}
