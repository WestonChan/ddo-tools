import type { JSX } from 'react'
import { useHoverCard, type LedgerCell } from '../../../../components'
import type { Effect } from '../../queries/items'
import { referenceHoverCard } from './referenceCards'
import { useQueryClient } from '@tanstack/react-query'
import { effectValue } from './structuredRows'
import { EnchantmentName, EnchantmentType, EnchantmentValue } from './EnchantmentCells'

export function EnchantmentRow({
  name,
  type,
  value,
  effect,
  nameProps,
  isGroup,
}: {
  name: string
  type?: string | null
  value?: string | null
  effect?: Effect
  nameProps?: LedgerCell['nameProps']
  isGroup?: boolean
}): JSX.Element {
  const hasCells = !!(effect || type || value)
  return (
    <div className="resources-enchantment-row hover-card-row">
      <EnchantmentName
        row={{ name, notes: effect?.notes, effect }}
        nameProps={nameProps}
        isGroup={isGroup}
      />
      {hasCells && (
        <>
          <EnchantmentType type={type} />
          <EnchantmentValue value={value} effect={effect} />
        </>
      )}
    </div>
  )
}

export function LinkedEnchantmentRow({
  effect,
  originName,
}: {
  effect: Effect
  originName: string
}): JSX.Element {
  const queryClient = useQueryClient()
  const { nameProps, keyboardProps } = useHoverCard(
    referenceHoverCard(queryClient, { kind: 'enchantment', effect, originName }),
    {
      isRow: true,
      getFocusElement: (name) => name.closest<HTMLElement>('.resources-hover-effect-row'),
    },
  )
  return (
    <div
      className="resources-hover-effect-row focus-ring-row focus-ring-row--inert focus-ring-proxy"
      tabIndex={0}
      {...keyboardProps}
    >
      <EnchantmentRow
        name={effect.name}
        effect={effect}
        nameProps={nameProps}
        type={effect.bonusType}
        value={effectValue(effect)}
      />
    </div>
  )
}
