import type { JSX } from 'react'

export function DetailMoreButton({
  isExpanded,
  onToggle,
  collapsedLabel,
}: {
  isExpanded: boolean
  onToggle: () => void
  collapsedLabel: string
}): JSX.Element {
  return (
    <button
      type="button"
      className="detail-card__more focus-ring-proxy"
      aria-expanded={isExpanded}
      onClick={onToggle}
    >
      {isExpanded ? 'Show less' : collapsedLabel}
    </button>
  )
}
