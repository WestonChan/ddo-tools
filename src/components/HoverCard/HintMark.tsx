import type { ComponentProps, JSX } from 'react'
import { SearchText } from '../SearchText'
import { HINT_OPEN_DELAY_MS, useHoverCard } from './HoverCard'

export function HintMark({
  text,
  words,
  hasTabStop = false,
  ...attributes
}: Omit<ComponentProps<'span'>, 'onClick'> & {
  text: string
  words?: readonly string[]
  hasTabStop?: boolean
}): JSX.Element {
  const { isOpen, nameProps, keyboardProps } = useHoverCard({
    kind: 'hint',
    delayMs: HINT_OPEN_DELAY_MS,
    render: () => (words?.length ? <SearchText text={text} words={words} /> : text),
  })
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
