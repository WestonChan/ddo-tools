import type { Slug } from '../../../../lib/api'
import type { Effect, EffectBonus } from '../../queries/items'
import type { SetTier } from '../../queries/sets'
import type { useEffectDetail } from '../../queries/useItems'
import type { CardReference, NameCard } from './cardReferences'
import { effectBonusCalculation, effectValue } from './structuredRows'
import { numberWithPlusSign } from './numberWithPlusSign'

type StatCard = Extract<NameCard, { cardless: string }> | { kind: 'enchantment'; slug: Slug }
type StatName = { name: string; card: StatCard }
type EffectLine = { kind: 'line'; card: CardReference<'enchantment'> & { effect: Effect } }
export type EnchantmentLine =
  Pick<EffectLine, 'card'> | (StatName & { type?: string | null; value?: string | null })
export type EnchantmentRow =
  | { kind: 'tier'; equippedCount: number; lines: EffectLine[] }
  | ({ kind: 'line' } & EnchantmentLine)
  | { kind: 'stat'; line: EnchantmentLine; calculation: string | null }
  | { kind: 'group'; line: EnchantmentLine; members: (StatName & { calculation: string | null })[] }

export function effectLines(effects: readonly Effect[], originName: string): EffectLine[] {
  return effects.map((effect) => ({
    kind: 'line',
    card: { kind: 'enchantment', effect, originName },
  }))
}

export function setTiers(tiers: readonly SetTier[], originName: string): EnchantmentRow[] {
  return tiers.map(({ equippedCount, effects }) => ({
    kind: 'tier',
    equippedCount,
    lines: effectLines(effects, originName),
  }))
}
function statCard(slug: Slug | null, current: Slug): StatCard {
  if (!slug) return { cardless: 'noStatReference' }
  if (slug === current) return { cardless: 'currentCard' }
  return { kind: 'enchantment', slug }
}

export function bonusStats(
  effect: Effect | undefined,
  detail: ReturnType<typeof useEffectDetail>['data'],
): EnchantmentRow[] {
  if (!effect?.bonuses.length)
    return (
      detail?.bonuses.map((bonus) => ({
        kind: 'line' as const,
        card: statCard(bonus.target_slug, effect?.slug ?? detail.slug),
        name: bonus.target,
        type: bonus.bonus_type,
      })) ?? []
    )
  const { bonuses } = effect
  const groupedBonuses = new Map<string, EffectBonus[]>()
  for (const bonus of bonuses) {
    if (!bonus.group) continue
    const key = `${bonus.group.slug}:${bonus.bonusType}:${bonus.value}`
    groupedBonuses.set(key, [...(groupedBonuses.get(key) ?? []), bonus])
  }
  const ungroupedBonuses = bonuses.filter((bonus) => !bonus.group)
  const rows: EnchantmentRow[] = []
  for (const members of groupedBonuses.values()) {
    const first = members[0]
    const value = numberWithPlusSign(first.value)
    const isHeaderValue = value === effectValue(effect) && first.bonusType === effect.bonusType
    rows.push({
      kind: 'group',
      line: {
        name: first.group!.name,
        card: statCard(first.group!.slug, effect.slug),
        type: isHeaderValue ? null : first.bonusType,
        value: isHeaderValue ? null : value,
      },
      members: members.map((bonus) => ({
        name: bonus.statName,
        card: statCard(bonus.statSlug, effect.slug),
        calculation: effectBonusCalculation(effect, bonus, detail),
      })),
    })
  }
  for (const bonus of ungroupedBonuses) {
    const isHeaderValue =
      bonuses.length === 1 &&
      bonus.statName === effect.name &&
      bonus.value === effect.value &&
      bonus.bonusType === effect.bonusType
    rows.push({
      kind: 'stat',
      line: {
        name: bonus.statName,
        card: statCard(bonus.statSlug, effect.slug),
        type: isHeaderValue ? null : bonus.bonusType,
        value: isHeaderValue ? null : numberWithPlusSign(bonus.value),
      },
      calculation: effectBonusCalculation(effect, bonus, detail),
    })
  }
  return rows
}
