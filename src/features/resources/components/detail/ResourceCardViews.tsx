import type { EnchantmentRow } from './enchantmentRows'
import { CardListRow } from './CardListRow'
import { countLabel } from './countLabel'
import { LinkedEnchantmentRow } from './EnchantmentRow'
import { EnchantmentName, DamageLine, TierHeading } from './EnchantmentCells'
import type { RecipeRowProps } from './RecipeRowViews'
import { RecipeRow } from './RecipeRow'
import { ReferenceName } from './ReferenceName'
import type { JSX, ReactNode, ComponentProps } from 'react'
import type { ItemClickie } from '../../queries/items'
import type { ItemSourceEntry, ItemStatSection } from './ItemDetailCard'
import { SourceRow } from './SourceRow'
import { CardNumber } from './CardNumber'
import { DetailStats, SeparatedFacts, SearchText } from '../../../../components'

export function DamageView({ entries }: { entries: readonly string[] }): JSX.Element {
  return (
    <>
      {entries.map((damage, index) => (
        <DamageLine key={index} text={damage} />
      ))}
    </>
  )
}

export function OtherNameView({ entries }: { entries: readonly string[] }): JSX.Element {
  return (
    <>
      {entries.map((description, index) => (
        <p key={index} data-card-piece="other-name" className="resources-hover-definition">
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

export function ListRowsView({
  entries,
}: {
  entries: readonly ComponentProps<typeof CardListRow>[]
}): JSX.Element {
  return (
    <div className="resources-hover-rows resources-linked-items">
      {entries.map((row, index) => (
        <CardListRow
          key={
            'kind' in row.card && 'slug' in row.card ? row.card.kind + '-' + row.card.slug : index
          }
          {...row}
        />
      ))}
    </div>
  )
}
export function ItemSourcesView({ entries }: { entries: readonly ItemSourceEntry[] }): JSX.Element {
  return (
    <ul className="resources-item-source-list">
      {entries.map((entry) => {
        const breadcrumb = [entry.pack, entry.patron].filter(Boolean).join(' › ')
        const descriptors: ReactNode[] = entry.descriptorParts.map((part) => (
          <span className="resources-item-source-descriptor">
            {entry.chests.includes(part) ? (
              <span className="resources-item-source-chest">
                <SearchText text={part} />
              </span>
            ) : (
              <SearchText text={part} />
            )}
          </span>
        ))
        if (entry.raidLabel)
          descriptors.push(
            <span className="resources-item-source-raid">
              {' '}
              <SearchText text={entry.raidLabel} />
            </span>,
          )
        if (entry.isRareLoot)
          descriptors.push(
            <span className="resources-item-source-rare">
              <SearchText text="Rare" />
            </span>,
          )
        return (
          <SourceRow
            key={entry.key}
            sourceKey={entry.key}
            name={entry.name}
            card={entry.card}
            level={entry.level}
            epicLevel={entry.epicLevel}
            wikiPageName={entry.hasWikiPage ? entry.name : undefined}
            wikiUrl={entry.wikiUrl}
            breadcrumb={breadcrumb ? <SearchText text={breadcrumb} /> : null}
            details={descriptors.length > 0 ? <SeparatedFacts facts={descriptors} /> : null}
            costLines={entry.costLines}
            noRecipeReason={entry.noRecipeReason}
          />
        )
      })}
    </ul>
  )
}

export function ItemStatsView({ entries }: { entries: readonly ItemStatSection[] }): JSX.Element {
  return (
    <>
      {entries.map(({ itemSlug, primaryStats, extraStats, damageReductionBypasses }) => (
        <DetailStats
          key={itemSlug}
          primaryStats={primaryStats}
          extraStats={extraStats}
          damageReductionBypasses={damageReductionBypasses}
        />
      ))}
    </>
  )
}

export function ItemClickiesView({ entries }: { entries: readonly ItemClickie[] }): JSX.Element {
  return (
    <ul className="resources-clicky-list">
      {entries.map((clickie) => (
        <li key={clickie.name} className="resources-clicky-row">
          <span className="resources-clicky-name">
            <SearchText text={clickie.name} />
          </span>
          {clickie.description && (
            <p className="resources-bonus-description">
              <SearchText text={clickie.description} />
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

export function RuleAlternativesView({ entries }: { entries: readonly string[] }): JSX.Element {
  return (
    <div className="resources-hover-rows">
      {entries.map((alternative, index) => (
        <div
          key={index}
          className="resources-hover-row hover-card-row resources-item-rule-alternative"
        >
          <SearchText text={alternative} />
        </div>
      ))}
    </div>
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
export function OriginView({ entries }: { entries: readonly string[] }): JSX.Element {
  return (
    <>
      {entries.map((name, index) => (
        <p key={index} data-card-piece="origin" className="resources-hover-origin">
          <ReferenceName
            card={{ cardless: 'openedFrom' }}
            hasInlineText
          >{`From ${name}`}</ReferenceName>
        </p>
      ))}
    </>
  )
}

export function SourceRecipesView({
  entries,
}: {
  entries: readonly RecipeRowProps[]
}): JSX.Element {
  return (
    <div className="resources-hover-rows">
      {entries.map((entry, index) => (
        <RecipeRow key={index} {...entry} />
      ))}
    </div>
  )
}
