import type { JSX } from 'react'
import { augmentSlotSymbol } from '../lib/augmentSlotSymbol'
import './AugmentSlotDisplay.css'

export function AugmentSlotDisplay({
  family,
  label,
  name,
}: {
  family: string
  label: string
  name: string
}): JSX.Element {
  const symbol = augmentSlotSymbol(family, label)
  return (
    <span
      className={
        symbol
          ? `augment-slot-symbol augment-slot-symbol--${symbol.appearance} augment-slot-symbol--display`
          : 'augment-slot-word augment-slot-word--display'
      }
      aria-label={`${name} slot`}
      title={`${name} slot`}
    >
      {symbol ? (
        <span aria-hidden="true">{symbol.letter}</span>
      ) : (
        <span className="augment-slot-word-label">{name}</span>
      )}
    </span>
  )
}
