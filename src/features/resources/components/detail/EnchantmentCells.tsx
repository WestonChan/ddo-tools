import type { JSX } from 'react'
import { SearchText, type LedgerCell } from '../../../../components'
import type { NameCard } from './cardReferences'
import { ReferenceName } from './ReferenceName'
import type { EffectRow } from './effectRows'
import { DetailHintMark } from './DetailHintMark'
import { EffectRowLabel } from './EffectRowLabel'
import { effectDamageText, isCalculatedEffectBonus } from './structuredRows'

export function DamageLine({ text }: { text: string }): JSX.Element {
  return (
    <span data-card-piece="damage" className="resources-effect-damage">
      <SearchText text={text} />
    </span>
  )
}

function emptyBonusCell(): JSX.Element {
  return (
    <span data-card-piece="empty" className="resources-bonus-empty">
      —
    </span>
  )
}

function calculatedMarker(): JSX.Element {
  return (
    <DetailHintMark
      className="resources-effect-calculated"
      aria-label="Calculated"
      text="Calculated stat bonus; hover the name for details"
    >
      ≈
    </DetailHintMark>
  )
}

export function EnchantmentName({
  row,
  nameProps,
  card,
}: {
  row: Pick<EffectRow, 'name'> &
    Partial<Pick<EffectRow, 'notes' | 'effect' | 'matchingNames' | 'choicePart' | 'socket'>>
  nameProps?: LedgerCell['nameProps']
  card?: NameCard
}): JSX.Element {
  const socket = row.socket
  const label = (
    <>
      {card ? (
        <ReferenceName card={card} hasInlineText>
          {row.name}
        </ReferenceName>
      ) : (
        <EffectRowLabel name={row.name} notes={row.notes ?? []} nameProps={nameProps} />
      )}
      {!!row.matchingNames?.length && (
        <>
          : <SearchText text={row.matchingNames.join(', ')} />
        </>
      )}
      {row.effect?.damage.map((damage, index) => (
        <DamageLine key={index} text={effectDamageText(damage)} />
      ))}
    </>
  )
  if (!socket)
    return (
      <span data-card-piece="enchantment-name" className="resources-effect-name">
        {label}
      </span>
    )
  return (
    <span
      data-card-piece="socket-name"
      className={`resources-effect-name resources-socket-name${socket.isEmpty ? ' resources-socket-name--empty' : ''}`}
    >
      <span
        className={`resources-effect-name__text${row.choicePart === 'name' ? ' resources-choice-heading' : ''}`}
      >
        {label}
        {socket.description && (
          <span data-card-piece="control-count" className="resources-socket-description">
            <SearchText text={socket.description} />
          </span>
        )}
      </span>
    </span>
  )
}

export function EnchantmentType({
  type,
  hint,
}: {
  type?: string | null
  hint?: string
}): JSX.Element {
  return type ? (
    <span data-card-piece="bonus-type" className="resources-effect-type">
      <SearchText text={type} hint={hint} />
    </span>
  ) : (
    emptyBonusCell()
  )
}
export function EnchantmentValue({
  value,
  effect,
}: {
  value?: string | null
  effect?: EffectRow['effect']
}): JSX.Element {
  return value ? (
    <span data-card-piece="enchantment-value" className="resources-effect-value num">
      <SearchText text={value} />
      {effect?.bonuses.some(isCalculatedEffectBonus) && calculatedMarker()}
    </span>
  ) : (
    emptyBonusCell()
  )
}
export function TierHeading(
  row: Pick<EffectRow, 'name' | 'craftingSystem' | 'onOpenItem'>,
): JSX.Element {
  return (
    <span data-card-piece="tier-heading" className="resources-set-tier-heading">
      {row.craftingSystem ? (
        <ReferenceName
          card={{ kind: 'craftingSystem', ...row.craftingSystem, onOpenItem: row.onOpenItem }}
          hasInlineText
        >
          {row.name}
        </ReferenceName>
      ) : (
        <SearchText text={row.name} />
      )}
    </span>
  )
}
