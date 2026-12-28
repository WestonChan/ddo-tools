import { ReferenceName } from './ReferenceName'
import type { JSX } from 'react'
import { apiDetailPath, type Slug } from '../../../../lib/api'
import {
  SearchText,
  ApiErrorNotice,
  StructuredDetailCard,
  detailCardSection,
  type DetailCardDefinition,
  type DetailCardFact,
  DetailValueRow,
  SeparatedFacts,
} from '../../../../components'
import {
  type Effect,
  type EffectBonus,
  type ResourceModifier,
  toEffectDamage,
} from '../../queries/items'
import { useEffectDetail } from '../../queries/useItems'
import { effectKindLabel } from '../../queries/effectKindLabel'
import {
  damageExpression,
  effectBonusCalculation,
  effectDamageText,
  effectHoverCopy,
  effectValue,
  type ItemEnhancementRow,
} from './structuredRows'
import { numberWithPlusSign } from './numberWithPlusSign'
import { ResourceStatusView } from './ResourceStatusView'
import { CountsView, DamageView, DescriptionView } from './ResourceCardViews'
import { NoteBadges } from './NoteMarker'
import { toNotes } from '../../queries/notes'

function matchingDamageExpressions(effect: Effect, modifiers: ResourceModifier[]): string[] {
  const normalizedNames = [effect.name, effect.verboseName].map((name) =>
    name.toLowerCase().replace(/[^a-z0-9]/g, ''),
  )
  return modifiers.flatMap((modifier) => {
    const modifierNames = [modifier.effectType, modifier.displayName ?? ''].map((name) =>
      name.toLowerCase().replace(/[^a-z0-9]/g, ''),
    )
    if (!modifierNames.some((name) => name && normalizedNames.includes(name))) return []
    const damage = damageExpression(modifier)
    return damage ? [damage] : []
  })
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

interface BonusDetailCardProps {
  bonusType?: { name: string; itemCount: number }
  effect?: Effect
  enhancement?: ItemEnhancementRow
  detailSlug?: Slug
  matchedAlias?: string | null
  originName?: string
  modifiers?: ResourceModifier[]
  verboseName?: string | null
}

function useBonusDetailDefinition({
  bonusType,
  effect,
  enhancement,
  detailSlug,
  matchedAlias,
  originName,
  modifiers = [],
  verboseName,
}: BonusDetailCardProps): DetailCardDefinition {
  const resolvedDetailSlug = detailSlug ?? effect?.slug ?? null
  const detailQuery = useEffectDetail(resolvedDetailSlug, Boolean(resolvedDetailSlug))
  const detail = detailQuery.data
  const knownKind = effect?.kind ?? detail?.kind
  const bonus = effect ?? enhancement
  const hoverCopy = bonus ? effectHoverCopy(bonus) : null
  const name = effect?.name ?? enhancement?.name ?? detail?.name ?? 'Loading bonus…'
  const value = effect ? effectValue(effect) : (enhancement?.value ?? null)
  const defaultValue = detail?.default_value
  const displayedValue = value ?? (defaultValue == null ? null : numberWithPlusSign(defaultValue))
  const tier = effect?.tier ?? detail?.tier
  const stepCountLabel = detail?.tier ? ` of ${detail.tier.steps.length}` : ''
  const description = hoverCopy?.description ?? null
  const damageRows = [
    ...(effect?.damage.map(effectDamageText) ?? []),
    ...(detail && !effect
      ? detail.damage.map((damage) => effectDamageText(toEffectDamage(damage)))
      : []),
    ...(effect ? matchingDamageExpressions(effect, modifiers) : []),
  ]
  const facts: DetailCardFact[] = [
    { label: 'Type', value: effect?.bonusType ?? enhancement?.type ?? detail?.category },
    { label: 'Value', value: displayedValue },
    {
      label: 'Tier',
      value: tier && <SeparatedFacts facts={[tier.group, `Step ${tier.rank}${stepCountLabel}`]} />,
    },
  ]
  const sections = [
    detailCardSection({
      key: 'matched-alias',
      heading: 'Also called',
      entries: matchedAlias ? [matchedAlias] : [],
      FullView: DescriptionView,
    }),
    detailCardSection({
      key: 'verbose-name',
      heading: 'Verbose name',
      entries:
        verboseName || hoverCopy?.verboseName ? [verboseName ?? hoverCopy?.verboseName ?? ''] : [],
      FullView: DescriptionView,
    }),
    detailCardSection({
      key: 'origin',
      entries: originName ? [originName] : [],
      FullView: OriginView,
    }),
    detailCardSection({
      key: 'stats',
      heading: 'Stats',
      entries: effect?.bonuses.length || detail?.bonuses.length ? [{ effect, detail }] : [],
      FullView: BonusStatsView,
    }),
    detailCardSection({
      key: 'damage',
      heading: 'Damage',
      entries: damageRows,
      FullView: DamageView,
    }),
    detailCardSection({
      key: 'description',
      heading: 'Description',
      entries: description ? [description] : [],
      FullView: DescriptionView,
    }),
    detailCardSection({
      key: 'found-on',
      heading: 'Found on',
      entries: detail
        ? [
            { label: 'Items', value: detail.items.total },
            ...(bonusType
              ? [{ label: `Items with ${bonusType.name}`, value: bonusType.itemCount }]
              : []),
            { label: 'Augments', value: detail.augments.total },
            { label: 'Set tiers', value: detail.set_tiers.total },
          ]
        : [],
      FullView: CountsView,
    }),
    detailCardSection({
      key: 'status',
      entries: detailQuery.error
        ? [
            <ApiErrorNotice
              error={detailQuery.error}
              path={
                resolvedDetailSlug ? apiDetailPath('effects', resolvedDetailSlug) : '/v1/effects'
              }
              missingResourceName="bonus"
              onRetry={() => void detailQuery.refetch()}
            />,
          ]
        : detailQuery.isPending && resolvedDetailSlug
          ? ['Loading bonus…']
          : [],
      FullView: ResourceStatusView,
    }),
  ]
  return {
    kicker: knownKind ? effectKindLabel(knownKind) : enhancement ? 'Enchantment' : '',
    name,
    wikiLink: detail?.wiki_url ? { href: detail.wiki_url, pageName: name } : undefined,
    facts,
    sections,
    badges: (
      <NoteBadges notes={detail ? toNotes(detail, apiDetailPath('effects', detail.slug)) : []} />
    ),
  }
}

export function BonusDetailCard(props: BonusDetailCardProps): JSX.Element {
  const definition = useBonusDetailDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function BonusHoverCard(props: BonusDetailCardProps): JSX.Element {
  const definition = useBonusDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}

type BonusStatEntry = { effect?: Effect; detail: ReturnType<typeof useEffectDetail>['data'] }

function BonusStatsView({ entries }: { entries: readonly BonusStatEntry[] }): JSX.Element {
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

function OriginView({ entries }: { entries: readonly string[] }): JSX.Element {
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
