import type { JSX, ReactNode } from 'react'
import { SearchText, useHoverCard, type HoverCard } from '../../../../components'

export function ResourceHoverAnchor({
  card,
  children,
  hasInlineText,
  onOpen,
}: {
  card: HoverCard
  children: ReactNode
  hasInlineText: boolean
  onOpen?: () => void
}): JSX.Element {
  const { isOpen, actingProps, nameProps, keyboardProps } = useHoverCard(card)
  const className = `resources-hover-anchor${hasInlineText ? ' resources-hover-anchor--inline focus-ring-proxy' : ''}`
  return onOpen ? (
    <button type="button" data-card-name="" className={className} {...actingProps} onClick={onOpen}>
      <SearchText text={children} />
    </button>
  ) : (
    <span
      data-card-name=""
      className={className}
      role="button"
      tabIndex={0}
      aria-expanded={isOpen}
      {...keyboardProps}
      {...nameProps}
    >
      <SearchText text={children} />
    </span>
  )
}
