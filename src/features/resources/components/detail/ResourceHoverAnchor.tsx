import type { JSX, ReactNode } from 'react'
import type { useHoverCard } from '../../../../components'

export function ResourceHoverAnchor({
  anchor,
  children,
  hasInlineText,
}: {
  anchor: ReturnType<typeof useHoverCard>
  children: ReactNode
  hasInlineText: boolean
}): JSX.Element {
  return (
    <span
      className={`resources-hover-anchor${hasInlineText ? ' resources-hover-anchor--inline focus-ring-proxy' : ''}`}
      tabIndex={0}
      {...anchor}
    >
      {children}
    </span>
  )
}
