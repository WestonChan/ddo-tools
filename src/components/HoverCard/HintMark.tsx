import type { ComponentProps, JSX } from 'react'
import { HINT_OPEN_DELAY_MS, useHoverCard } from './HoverCard'

export function HintMark({
  text,
  hasTabStop = false,
  ...attributes
}: Omit<ComponentProps<'span'>, 'onClick'> & {
  text: string
  hasTabStop?: boolean
}): JSX.Element {
  const { isOpen, nameProps, keyboardProps } = useHoverCard({
    kind: 'hint',
    delayMs: HINT_OPEN_DELAY_MS,
    render: () => text,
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
