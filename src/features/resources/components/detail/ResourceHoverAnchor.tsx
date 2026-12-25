import type { JSX, ReactNode } from 'react'
import { useHoverCard, type HoverCardOptions } from '../../../../components'

export function ResourceHoverAnchor({
  card,
  children,
  hasInlineText,
}: {
  card: HoverCardOptions
  children: ReactNode
  hasInlineText: boolean
}): JSX.Element {
  const { isOpen, nameProps, keyboardProps } = useHoverCard(card)
  return (
    <span
      className={`resources-hover-anchor${hasInlineText ? ' resources-hover-anchor--inline focus-ring-proxy' : ''}`}
      role="button"
      tabIndex={0}
      aria-expanded={isOpen}
      {...keyboardProps}
      {...nameProps}
    >
      {children}
    </span>
  )
}
