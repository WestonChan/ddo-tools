import type { JSX } from 'react'
import { augmentSlotSymbol } from '../lib/augmentSlotSymbol'
import './AugmentSlotDisplay.css'

export function AugmentSlotDisplay({
  family,
  label,
  name,
  isNamedByAdjacentText = false,
}: {
  family: string
  label: string
  name: string
  isNamedByAdjacentText?: boolean
}): JSX.Element {
  const symbol = augmentSlotSymbol(family, label)
  return (
    <span
      className={
        symbol
          ? `augment-slot-symbol augment-slot-symbol--${symbol.appearance} augment-slot-symbol--display`
          : 'augment-slot-word augment-slot-word--display'
      }
      role={isNamedByAdjacentText ? undefined : 'img'}
      aria-label={isNamedByAdjacentText ? undefined : name}
      aria-hidden={isNamedByAdjacentText || undefined}
      title={name}
    >
      {symbol ? (
        <span aria-hidden="true">{symbol.letter}</span>
      ) : (
        <span className="augment-slot-word-label">{name}</span>
      )}
    </span>
  )
}
