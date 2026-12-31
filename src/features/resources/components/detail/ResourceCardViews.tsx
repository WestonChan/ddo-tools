import { EffectRowLabel } from './EffectRowLabel'
import { referenceHoverCard } from './referenceCards'
import { useQueryClient } from '@tanstack/react-query'
import type { RecipeRowProps } from './RecipeRowViews'
import { RecipeRow } from './RecipeRow'
import type { Slug } from '../../../../lib/api'
import type { OpenItem } from './useOpenItemFromCard'
import type { ResourceCostLine } from './resourceCostLines'
import { numberWithPlusSign } from './numberWithPlusSign'
import type { CardReference } from './cardReferences'
import type { useEffectDetail } from '../../queries/useItems'
import type { SourceQuest } from '../../queries/sources'
import { effectBonusCalculation, effectDamageText, effectValue } from './structuredRows'
import type { SetDetail, SetTier } from '../../queries/sets'
import { ReferenceName } from './ReferenceName'
import type { JSX, ReactNode } from 'react'
import type { ItemClickie, Effect, EffectBonus } from '../../queries/items'
import type { ItemSourceEntry, ItemStatSection } from './ItemDetailCard'
import { SourceRow } from './SourceRow'
import { DetailHintMark } from './DetailHintMark'
import {
  DetailStats,
  useHoverCard,
  CostLineList,
  SeparatedFacts,
  SearchText,
  DetailValueRow,
} from '../../../../components'

export function DamageView({ entries }: { entries: readonly string[] }): JSX.Element {
  return (
    <>
      {entries.map((damage, index) => (
        <DetailValueRow
          key={`${damage}-${index}`}
          label="Damage"
          value={damage}
          tone="damage"
          className="hover-card-row"
        />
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
      {entries.map((count) => (
        <DetailValueRow
          key={count.label}
          label={count.label}
          value={count.value}
          className="hover-card-row"
        />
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
        <LinkedPieceRow key={slug} {...facts}>
          <ReferenceName
            card={{ kind: 'item', slug, onOpenItem }}
            hasInlineText
            onOpen={() => onOpenItem(slug, name)}
          >
            {name}
          </ReferenceName>
        </LinkedPieceRow>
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
        <LinkedPieceRow key={slug} minimumLevel={minimumLevel}>
          <ReferenceName card={{ kind: 'augment', slug }} hasInlineText>
            {name}
          </ReferenceName>
        </LinkedPieceRow>
      ))}
    </div>
  )
}

export function LinkedPieceRow({
  children,
  slot,
  minimumLevel,
  isRareLoot,
  chest,
  price = [],
  tier,
  pack,
}: Omit<LinkedItem, 'slug' | 'name' | 'onOpenItem'> & { children: ReactNode }): JSX.Element {
  const facts = [
    minimumLevel != null && `ML ${minimumLevel}`,
    chest,
    isRareLoot && 'Rare',
    tier,
    pack,
  ]
  return (
    <div className="resources-hover-row resources-source-item-row hover-card-row">
      <span>{children}</span>
      {slot && (
        <span>
          <SearchText text={slot} />
        </span>
      )}
      {facts.some(Boolean) && (
        <span className="resources-source-item-details">
          <SeparatedFacts facts={facts} />
        </span>
      )}
      <CostLineList lines={price} />
    </div>
  )
}

function SourceLevel({
  level,
  epicLevel,
}: Pick<ItemSourceEntry, 'level' | 'epicLevel'>): JSX.Element {
  const className = 'resources-item-source-level'
  const levels = [level, epicLevel].filter((level) => level !== null).join(' / ')
  const label = <SearchText text={`Level ${levels}`} />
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
        const groupName = (
          <ReferenceName card={{ cardless: 'membersListedHere' }} hasInlineText>
            {members[0].group!.name}
          </ReferenceName>
        )
        return (
          <div key={key} className="resources-effect-bonus-group">
            {numberWithPlusSign(members[0].value) === effectValue(effect) &&
            members[0].bonusType === effect.bonusType ? (
              <div className="resources-hover-row hover-card-row">{groupName}</div>
            ) : (
              <DetailValueRow
                label={groupName}
                value={numberWithPlusSign(members[0].value)}
                type={members[0].bonusType}
                className="hover-card-row"
              />
            )}
            {members.map((bonus, index) => {
              const calculation = effectBonusCalculation(effect, bonus, detail)
              return (
                <div key={`${bonus.statName}-${index}`} className="resources-effect-group-member">
                  <span>
                    <SearchText text={bonus.statName} />
                  </span>
                  {calculation && (
                    <span className="resources-effect-calculation">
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
          bonuses.length === 1 && bonus.statName === effect.name && bonus.value === effect.value
        return (
          <div
            key={`${bonus.statName}-${bonus.bonusType}-${index}`}
            className="resources-effect-ungrouped-bonus"
          >
            {isHeaderValue ? (
              <div className="resources-hover-row hover-card-row">
                <SearchText text={bonus.statName} />
              </div>
            ) : (
              <DetailValueRow
                label={bonus.statName}
                value={numberWithPlusSign(bonus.value)}
                type={bonus.bonusType}
                className="hover-card-row"
              />
            )}
            {calculation && (
              <span className="resources-effect-calculation">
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
            <div
              key={`${bonus.target}-${bonusIndex}`}
              className="resources-hover-row hover-card-row"
            >
              <div>
                <SeparatedFacts facts={[bonus.target, bonus.bonus_type]} />
              </div>
            </div>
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
        <p key={index} className="resources-hover-origin">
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
        <EffectCardRow
          key={`${effect.slug}-${effect.sortOrder}`}
          effect={effect}
          originName={originName}
        />
      ))}
    </>
  )
}

function EffectCardRow({
  effect,
  originName,
  emptyCell,
}: {
  effect: Effect
  originName: string
  emptyCell?: string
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
      <DetailValueRow
        label={<EffectRowLabel name={effect.name} notes={effect.notes} nameProps={nameProps} />}
        value={effectValue(effect) ?? emptyCell ?? ''}
        type={effect.bonusType ?? emptyCell}
        className="hover-card-row"
      />
      {effect.damage.map((damage, index) => (
        <span key={index} className="resources-effect-damage">
          <SearchText text={effectDamageText(damage)} />
        </span>
      ))}
    </div>
  )
}

export function SourceQuestsView({
  entries,
}: {
  entries: readonly (SourceQuest & { onOpenItem?: OpenItem })[]
}): JSX.Element {
  return (
    <div className="resources-hover-rows">
      {entries.map((quest) => (
        <div key={quest.slug} className="resources-hover-row hover-card-row">
          <ReferenceName
            card={{ kind: 'quest', slug: quest.slug, onOpenItem: quest.onOpenItem }}
            hasInlineText={false}
          >
            {quest.name}
          </ReferenceName>
          <span>
            <SearchText text={quest.level === null ? '' : `Level ${quest.level}`} />
          </span>
        </div>
      ))}
    </div>
  )
}

export function AcceptedItemsView({
  entries,
}: {
  entries: readonly (CardReference<'itemList' | 'itemRule'> & { count: string })[]
}): JSX.Element {
  return (
    <div className="resources-hover-rows resources-accepted-items">
      {entries.map(({ count, ...definition }) => (
        <div
          key={`${definition.kind}-${definition.slug}`}
          className="resources-hover-row hover-card-row"
        >
          <ReferenceName card={definition} hasInlineText>
            {definition.name}
          </ReferenceName>
          <span>
            <SearchText text={count} />
          </span>
        </div>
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
            <span>
              <SearchText text={`${tier.equippedCount} pieces`} />
            </span>
          </div>
          {tier.effects.map((effect) => (
            <EffectCardRow
              key={`${effect.slug}-${effect.sortOrder}`}
              effect={effect}
              originName={tier.originName}
              emptyCell="—"
            />
          ))}
        </div>
      ))}
    </>
  )
}
