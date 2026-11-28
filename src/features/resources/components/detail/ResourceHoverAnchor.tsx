import type { JSX, ReactNode } from 'react'
import type { useHoverCard } from '../../../../components'

export function ResourceHoverAnchor({
  anchor,
  children,
}: {
  anchor: ReturnType<typeof useHoverCard>
  children: ReactNode
}): JSX.Element {
  return (
    <span className="resources-hover-anchor" tabIndex={0} {...anchor}>
      {children}
    </span>
  )
}
