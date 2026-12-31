import type { JSX } from 'react'
import { useHoverCard } from '../../../../components'
import type { EnchantmentLine } from './enchantmentRows'
import { nameHoverCard } from './referenceCards'
import { useQueryClient } from '@tanstack/react-query'
import { effectValue } from './structuredRows'
import { EnchantmentName, EnchantmentType, EnchantmentValue } from './EnchantmentCells'

export function LinkedEnchantmentRow(props: EnchantmentLine): JSX.Element {
  const queryClient = useQueryClient()
  const { card } = props
  const anchor = useHoverCard(nameHoverCard(queryClient, card), {
    isRow: true,
    getFocusElement: (name) => name.closest<HTMLElement>('.resources-hover-effect-row'),
  })
  const effect = 'effect' in card ? card.effect : undefined
  const { name, type, value } =
    'name' in props
      ? props
      : {
          name: props.card.effect.name,
          type: props.card.effect.bonusType,
          value: effectValue(props.card.effect),
        }
  const row = (
    <div className="resources-enchantment-row hover-card-row">
      <EnchantmentName row={{ name, notes: effect?.notes, effect }} nameProps={anchor?.nameProps} />
      {!!(effect || type || value) && (
        <>
          <EnchantmentType type={type} />
          <EnchantmentValue value={value} effect={effect} />
        </>
      )}
    </div>
  )
  if (!anchor) return row
  return (
    <div
      className="resources-hover-effect-row focus-ring-row focus-ring-row--inert focus-ring-proxy"
      tabIndex={0}
      {...anchor.keyboardProps}
    >
      {row}
    </div>
  )
}
