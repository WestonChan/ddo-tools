import type { JSX, ReactNode } from 'react'
import { FoldArrow } from '../../../../components'

export function FoldLine({
  children,
  isExpanded,
  onToggle,
  actionLabel,
  className = '',
}: {
  children: ReactNode
  isExpanded: boolean
  onToggle: () => void
  actionLabel?: string
  className?: string
}): JSX.Element {
  return (
    <button
      type="button"
      className={`resources-fold-line focus-ring-row focus-ring-proxy ${className}`}
      aria-expanded={isExpanded}
      onClick={onToggle}
    >
      <span>{children}</span>{' '}
      <span className={actionLabel ? 'resources-fold-line__action' : undefined}>
        {actionLabel}
        <FoldArrow isExpanded={isExpanded} />
      </span>
    </button>
  )
}
