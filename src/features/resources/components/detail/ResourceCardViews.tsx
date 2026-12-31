import { CardListRow } from './CardListRow'
import { CardLevel } from './CardLevel'
import { countLabel } from './countLabel'
import { type StatCard, LinkedEnchantmentRow } from './EnchantmentRow'
import { EnchantmentName, DamageLine, TierHeading } from './EnchantmentCells'
import type { RecipeRowProps } from './RecipeRowViews'
import { RecipeRow } from './RecipeRow'
import type { Slug } from '../../../../lib/api'
import type { OpenItem } from './useOpenItemFromCard'
import type { ResourceCostLine } from './resourceCostLines'
import { numberWithPlusSign } from './numberWithPlusSign'
import type { CardReference } from './cardReferences'
import type { useEffectDetail } from '../../queries/useItems'
import type { SourceQuest } from '../../queries/sources'
import { effectBonusCalculation, effectValue } from './structuredRows'
import type { SetDetail, SetTier } from '../../queries/sets'
import { ReferenceName } from './ReferenceName'
import type { JSX, ReactNode } from 'react'
import type { ItemClickie, Effect, EffectBonus } from '../../queries/items'
import type { ItemSourceEntry, ItemStatSection } from './ItemDetailCard'
import { SourceRow } from './SourceRow'
import { DetailHintMark } from './DetailHintMark'
import { CardCount } from './CardCount'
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
            <CardCount count={value} />
          </span>
        </div>
      ))}
    </>
  )
}

type LinkedItem = {
  slug: Slug
  name: string
  slot?: string
  minimumLevel?: number | null
  isRareLoot?: boolean
  chest?: string | null
  price?: ResourceCostLine[]
  tier?: string | null
  pack?: string | null
  onOpenItem: OpenItem
}

export function LinkedItemsView({ entries }: { entries: readonly LinkedItem[] }): JSX.Element {
  return (
    <div className="resources-hover-rows resources-linked-items">
      {entries.map(({ slug, name, onOpenItem, ...facts }) => (
        <CardListRow key={slug} {...facts}>
          <ReferenceName
            card={{ kind: 'item', slug, onOpenItem }}
            hasInlineText
            onOpen={() => onOpenItem(slug, name)}
          >
            {name}
          </ReferenceName>
        </CardListRow>
      ))}
    </div>
  )
}

export function LinkedAugmentsView({
  entries,
}: {
  entries: Readonly<SetDetail['augments']>
}): JSX.Element {
  return (
    <div className="resources-hover-rows resources-linked-items">
      {entries.map(({ slug, name, minimumLevel }) => (
        <CardListRow key={slug} minimumLevel={minimumLevel}>
          <ReferenceName card={{ kind: 'augment', slug }} hasInlineText>
            {name}
          </ReferenceName>
        </CardListRow>
      ))}
    </div>
  )
}

function SourceLevel({
  level,
  epicLevel,
}: Pick<ItemSourceEntry, 'level' | 'epicLevel'>): JSX.Element {
  const className = 'resources-item-source-level'
  const label = <CardLevel level={level} epicLevel={epicLevel} />
  return level !== null && epicLevel !== null ? (
    <DetailHintMark className={className} text={`Heroic ${level}, epic ${epicLevel}`}>
      {label}
    </DetailHintMark>
  ) : (
    <span className={className}>{label}</span>
  )
}

export function ItemSourcesView({ entries }: { entries: readonly ItemSourceEntry[] }): JSX.Element {
  return (
    <ul className="resources-item-source-list">
      {entries.map((entry) => {
        const hasLevel = entry.level !== null || entry.epicLevel !== null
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
            title={
              <ReferenceName card={entry.card} hasInlineText={false}>
                {entry.name}
              </ReferenceName>
            }
            wikiPageName={entry.hasWikiPage ? entry.name : undefined}
            wikiUrl={entry.wikiUrl}
            fact={hasLevel ? <SourceLevel level={entry.level} epicLevel={entry.epicLevel} /> : null}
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

function statCard(slug: Slug | null, current: Slug): StatCard {
  if (!slug) return { cardless: 'noStatReference' }
  if (slug === current) return { cardless: 'currentCard' }
  return { kind: 'enchantment', slug }
}

function EffectBonusRows({
  effect,
  bonuses,
  detail,
}: {
  effect: Effect
  bonuses: EffectBonus[]
  detail: ReturnType<typeof useEffectDetail>['data']
}): JSX.Element {
  const groupedBonuses = new Map<string, EffectBonus[]>()
  for (const bonus of bonuses) {
    if (!bonus.group) continue
    const key = `${bonus.group.slug}:${bonus.bonusType}:${bonus.value}`
    groupedBonuses.set(key, [...(groupedBonuses.get(key) ?? []), bonus])
  }
  const ungroupedBonuses = bonuses.filter((bonus) => !bonus.group)
  return (
    <>
      {[...groupedBonuses].map(([key, members]) => {
        const first = members[0]
        const value = numberWithPlusSign(first.value)
        const isHeaderValue = value === effectValue(effect) && first.bonusType === effect.bonusType
        return (
          <div key={key} className="resources-effect-bonus-group">
            <LinkedEnchantmentRow
              name={first.group!.name}
              card={statCard(first.group!.slug, effect.slug)}
              type={isHeaderValue ? null : first.bonusType}
              value={isHeaderValue ? null : value}
            />
            {members.map((bonus, index) => {
              const calculation = effectBonusCalculation(effect, bonus, detail)
              return (
                <div key={`${bonus.statName}-${index}`} className="resources-effect-group-member">
                  <EnchantmentName
                    row={{ name: bonus.statName }}
                    card={statCard(bonus.statSlug, effect.slug)}
                  />
                  {calculation && (
                    <span data-card-piece="calculation" className="resources-effect-calculation">
                      <SeparatedFacts facts={['Calculated', calculation]} />
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )
      })}
      {ungroupedBonuses.map((bonus, index) => {
        const calculation = effectBonusCalculation(effect, bonus, detail)
        const isHeaderValue =
          bonuses.length === 1 &&
          bonus.statName === effect.name &&
          bonus.value === effect.value &&
          bonus.bonusType === effect.bonusType
        return (
          <div
            key={`${bonus.statName}-${bonus.bonusType}-${index}`}
            className="resources-effect-ungrouped-bonus"
          >
            <LinkedEnchantmentRow
              name={bonus.statName}
              card={statCard(bonus.statSlug, effect.slug)}
              type={isHeaderValue ? null : bonus.bonusType}
              value={isHeaderValue ? null : numberWithPlusSign(bonus.value)}
            />
            {calculation && (
              <span data-card-piece="calculation" className="resources-effect-calculation">
                <SeparatedFacts facts={['Calculated', calculation]} />
              </span>
            )}
          </div>
        )
      })}
    </>
  )
}

type BonusStatEntry = { effect?: Effect; detail: ReturnType<typeof useEffectDetail>['data'] }

export function BonusStatsView({ entries }: { entries: readonly BonusStatEntry[] }): JSX.Element {
  return (
    <>
      {entries.map(({ effect, detail }, index) =>
        effect?.bonuses.length ? (
          <EffectBonusRows key={index} effect={effect} bonuses={effect.bonuses} detail={detail} />
        ) : (
          detail?.bonuses.map((bonus, bonusIndex) => (
            <LinkedEnchantmentRow
              key={bonusIndex}
              card={statCard(bonus.target_slug, effect?.slug ?? detail.slug)}
              name={bonus.target}
              type={bonus.bonus_type}
            />
          ))
        ),
      )}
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

export function AugmentEffectsView({
  entries,
}: {
  entries: readonly { effect: Effect; originName: string }[]
}): JSX.Element {
  return (
    <>
      {entries.map(({ effect, originName }) => (
        <LinkedEnchantmentRow
          key={`${effect.slug}-${effect.sortOrder}`}
          card={{ kind: 'enchantment', effect, originName }}
        />
      ))}
    </>
  )
}

export function SourceQuestsView({
  entries,
}: {
  entries: readonly (SourceQuest & { onOpenItem?: OpenItem })[]
}): JSX.Element {
  return (
    <div className="resources-hover-rows resources-linked-items">
      {entries.map((quest) => (
        <CardListRow key={quest.slug} level={quest.level}>
          <ReferenceName
            card={{ kind: 'quest', slug: quest.slug, onOpenItem: quest.onOpenItem }}
            hasInlineText
          >
            {quest.name}
          </ReferenceName>
        </CardListRow>
      ))}
    </div>
  )
}

export function AcceptedItemsView({
  entries,
}: {
  entries: readonly (CardReference<'itemList' | 'itemRule'> & { count: number })[]
}): JSX.Element {
  return (
    <div className="resources-hover-rows resources-linked-items">
      {entries.map(({ count, ...definition }) => (
        <CardListRow key={`${definition.kind}-${definition.slug}`} count={count}>
          <ReferenceName card={definition} hasInlineText>
            {definition.name}
          </ReferenceName>
        </CardListRow>
      ))}
    </div>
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

export function SetTiersView({
  entries,
}: {
  entries: readonly (SetTier & { originName: string })[]
}): JSX.Element {
  return (
    <>
      {entries.map((tier) => (
        <div key={tier.equippedCount}>
          <div className="resources-set-tier hover-card-row">
            <TierHeading name={countLabel(tier.equippedCount, 'piece')} />
          </div>
          {tier.effects.map((effect) => (
            <LinkedEnchantmentRow
              key={`${effect.slug}-${effect.sortOrder}`}
              card={{ kind: 'enchantment', effect, originName: tier.originName }}
            />
          ))}
        </div>
      ))}
    </>
  )
}
