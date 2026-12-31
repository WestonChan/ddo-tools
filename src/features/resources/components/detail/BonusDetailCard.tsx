import { apiDetailPath, type Slug } from '../../../../lib/api'
import { ApiErrorNotice } from '../../../../components'
import { type Effect, type ResourceModifier, toEffectDamage } from '../../queries/items'
import { useEffectDetail } from '../../queries/useItems'
import type { ResourceDefinition } from './ResourceCard'
import {
  damageExpression,
  effectDamageText,
  effectHoverCopy,
  effectValue,
  type ItemEnhancementRow,
} from './structuredRows'
import { numberWithPlusSign } from './numberWithPlusSign'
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

export interface BonusDetailCardProps {
  bonusType?: { name: string; itemCount: number }
  effect?: Effect
  enhancement?: ItemEnhancementRow
  detailSlug?: Slug
  matchedAlias?: string | null
  originName?: string
  modifiers?: ResourceModifier[]
  verboseName?: string | null
}

export function useBonusDetailDefinition({
  bonusType,
  effect,
  enhancement,
  detailSlug,
  matchedAlias,
  originName,
  modifiers = [],
  verboseName,
}: BonusDetailCardProps): ResourceDefinition {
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
  const facts = {
    type: effect?.bonusType ?? enhancement?.type ?? detail?.category,
    value: displayedValue,
    tier: tier && [tier.group, `Step ${tier.rank}${stepCountLabel}`],
  }
  const sections = {
    description: description ? [description] : [],
    'matched-alias': matchedAlias ? [matchedAlias] : [],
    'verbose-name':
      verboseName || hoverCopy?.verboseName ? [verboseName ?? hoverCopy?.verboseName ?? ''] : [],
    origin: originName ? [originName] : [],
    'granted-stats': effect?.bonuses.length || detail?.bonuses.length ? [{ effect, detail }] : [],
    damage: damageRows,
    'found-on': detail
      ? [
          { label: 'Items', value: detail.items.total },
          ...(bonusType
            ? [{ label: `Items with ${bonusType.name}`, value: bonusType.itemCount }]
            : []),
          { label: 'Augments', value: detail.augments.total },
          { label: 'Set tiers', value: detail.set_tiers.total },
        ]
      : [],
    status: detailQuery.error
      ? [
          <ApiErrorNotice
            error={detailQuery.error}
            path={resolvedDetailSlug ? apiDetailPath('effects', resolvedDetailSlug) : '/v1/effects'}
            missingResourceName="bonus"
            onRetry={() => void detailQuery.refetch()}
          />,
        ]
      : detailQuery.isPending && resolvedDetailSlug
        ? ['Loading bonus…']
        : [],
  }
  return {
    kind: 'enchantment',
    effectKind: knownKind,
    isEnhancement: !!enhancement,
    name,
    wikiLink: detail?.wiki_url ? { href: detail.wiki_url, pageName: name } : undefined,
    facts,
    sections,
    notes: detail ? toNotes(detail, apiDetailPath('effects', detail.slug)) : [],
  }
}
