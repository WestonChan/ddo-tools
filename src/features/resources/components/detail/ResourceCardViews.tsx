import { CardNumber } from './CardNumber'
import type { EnchantmentRow } from './enchantmentRows'
import { countLabel } from './countLabel'
import { LinkedEnchantmentRow } from './EnchantmentRow'
import { EnchantmentName, DamageLine, TierHeading } from './EnchantmentCells'
import type { JSX } from 'react'
import { SearchText, SeparatedFacts } from '../../../../components'

export function DamageView({ entries }: { entries: readonly string[] }): JSX.Element {
  return (
    <>
      {entries.map((damage, index) => (
        <DamageLine key={index} text={damage} />
      ))}
    </>
  )
}

export function DescriptionView({ entries }: { entries: readonly string[] }): JSX.Element {
  return (
    <>
      {entries.map((description, index) => (
        <p key={index} className="resources-hover-definition">
          <SearchText text={description} />
        </p>
      ))}
    </>
  )
}

export function CountsView({
  entries,
}: {
  entries: readonly { label: string; value: number }[]
}): JSX.Element {
  return (
    <>
      {entries.map(({ label, value }) => (
        <div key={label} className="detail-value-row hover-card-row">
          <span data-card-piece="count-label" className="detail-value-row__label">
            <SearchText text={label} />
          </span>
          <span data-card-piece="count" className="detail-value-row__value num">
            <CardNumber value={value} />
          </span>
        </div>
      ))}
    </>
  )
}

function Calculation({ text }: { text: string | null }): JSX.Element | null {
  return text ? (
    <span data-card-piece="calculation" className="resources-effect-calculation">
      <SeparatedFacts facts={['Calculated', text]} />
    </span>
  ) : null
}
export function EnchantmentRowsView({
  entries,
}: {
  entries: readonly EnchantmentRow[]
}): JSX.Element {
  return (
    <>
      {entries.map((entry, index) => {
        switch (entry.kind) {
          case 'tier':
            return (
              <div key={entry.equippedCount}>
                <div className="resources-set-tier hover-card-row">
                  <TierHeading name={countLabel(entry.equippedCount, 'piece')} />
                </div>
                {entry.lines.map(({ card }) => (
                  <LinkedEnchantmentRow
                    key={card.effect.slug + '-' + card.effect.sortOrder}
                    card={card}
                  />
                ))}
              </div>
            )
          case 'line':
            return <LinkedEnchantmentRow key={index} {...entry} />
          case 'stat':
            return (
              <div key={index} className="resources-effect-ungrouped-bonus">
                <LinkedEnchantmentRow {...entry.line} />
                <Calculation text={entry.calculation} />
              </div>
            )
          case 'group':
            return (
              <div key={index} className="resources-effect-bonus-group">
                <LinkedEnchantmentRow {...entry.line} />
                {entry.members.map(({ card, name, calculation }, memberIndex) => (
                  <div key={memberIndex} className="resources-effect-group-member">
                    <EnchantmentName row={{ name }} card={card} />
                    <Calculation text={calculation} />
                  </div>
                ))}
              </div>
            )
        }
      })}
    </>
  )
}
