import { isRecord } from '../isRecord'
import { slugFromPathSegment } from './entityPaths'
import { apiName, apiReference, apiSlug } from './names'
import { responseErrorMessage } from './responseErrorMessage'
import { isApiNote } from './notes'
import type {
  ServedEffect,
  ServedEffectDetail,
  ServedCarrierLine,
  ServedCarrier,
  ApiEffectCarrier,
  ApiEffectBonus,
  ApiEffect,
  ApiEffectCarrierLine,
  ApiEffectDetail,
  ApiEffectVocabularyRow,
} from './types'

function isApiEffectDamage(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.trigger === 'string' &&
    typeof value.damage_type === 'string' &&
    Number.isSafeInteger(value.dice_number) &&
    Number.isSafeInteger(value.dice_sides) &&
    Number.isSafeInteger(value.dice_bonus) &&
    Number.isSafeInteger(value.amount_from) &&
    Number.isFinite(value.scale)
  )
}

function isApiEffectBonus(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.stat_category === 'string' &&
    typeof value.bonus_type === 'string' &&
    Number.isSafeInteger(value.value) &&
    (value.amount_source === 'owner' ||
      value.amount_source === 'default' ||
      value.amount_source === 'constant') &&
    Number.isFinite(value.scale) &&
    (value.group == null ||
      (isRecord(value.group) &&
        typeof value.group.slug === 'string' &&
        slugFromPathSegment(value.group.slug) !== null &&
        typeof value.group.name === 'string'))
  )
}

function hasEffectFields(value: unknown): value is ServedEffect {
  if (!isRecord(value)) return false
  return (
    Array.isArray(value.notes) &&
    value.notes.every(isApiNote) &&
    typeof value.name === 'string' &&
    typeof value.verbose_name === 'string' &&
    (value.description == null || typeof value.description === 'string') &&
    (value.value == null || Number.isSafeInteger(value.value)) &&
    (value.value2 == null || Number.isSafeInteger(value.value2)) &&
    (value.bonus_type == null || typeof value.bonus_type === 'string') &&
    (value.tier == null ||
      (isRecord(value.tier) &&
        typeof value.tier.group === 'string' &&
        Number.isSafeInteger(value.tier.rank))) &&
    Array.isArray(value.bonuses) &&
    value.bonuses.every(isApiEffectBonus) &&
    Array.isArray(value.damage) &&
    value.damage.every(isApiEffectDamage)
  )
}

function effectBonuses(
  bonuses: ServedEffect['bonuses'],
  path: string,
  prefix: string,
): ApiEffectBonus[] {
  return bonuses.map((bonus, index) => ({
    ...bonus,
    stat: apiName(bonus.stat, path, `${prefix}bonuses[${index}].stat`),
  }))
}

export function toApiEffect(value: ServedEffect, path: string, prefix: string): ApiEffect {
  const { effect, ...line } = value
  const bonuses = effectBonuses(line.bonuses, path, prefix)
  if (effect === undefined)
    return {
      ...line,
      bonuses,
      effect_slug: apiSlug(line.effect_slug, path, prefix + 'effect_slug'),
    }
  const { slug } = apiReference(effect, path, prefix + 'effect.')
  return {
    ...line,
    bonuses,
    effect_slug: slug,
    ...('id' in effect ? { effect_id: effect.id } : {}),
  }
}

export function isApiEffect(value: unknown): value is ServedEffect {
  return (
    hasEffectFields(value) &&
    responseErrorMessage(() => toApiEffect(value, '/v1/effects', '')) === null
  )
}

export function effectListResponseError(value: unknown, path: string, prefix = ''): string | null {
  if (!Array.isArray(value)) return `Invalid response for ${path}: ${prefix}effects`
  for (const [index, line] of value.entries()) {
    const field = `${prefix}effects[${index}]`
    if (!hasEffectFields(line)) return `Invalid response for ${path}: ${field}`
    const error = responseErrorMessage(() => toApiEffect(line, path, field + '.'))
    if (error) return error
  }
  return null
}

export function isApiEffectVocabularyRow(value: unknown): value is ApiEffectVocabularyRow {
  if (!isRecord(value)) return false
  return (
    (value.matched_alias === null || typeof value.matched_alias === 'string') &&
    typeof value.slug === 'string' &&
    slugFromPathSegment(value.slug) !== null &&
    typeof value.name === 'string' &&
    (value.kind === 'effect' || value.kind === 'stat' || value.kind === 'group') &&
    Number.isSafeInteger(value.item_count) &&
    Number.isSafeInteger(value.augment_count) &&
    Number.isSafeInteger(value.set_count) &&
    Array.isArray(value.bonus_types) &&
    value.bonus_types.every(
      (bonusType: unknown) =>
        isRecord(bonusType) &&
        typeof bonusType.name === 'string' &&
        Number.isSafeInteger(bonusType.item_count),
    )
  )
}

function isEffectCarrierLine(value: unknown): value is ServedCarrierLine {
  return (
    isRecord(value) &&
    hasEffectFields(value.line) &&
    (value.bonuses == null ||
      (Array.isArray(value.bonuses) && value.bonuses.every(isApiEffectBonus))) &&
    (value.amount_source == null || typeof value.amount_source === 'string') &&
    (value.bonus_type == null || typeof value.bonus_type === 'string') &&
    (value.scale == null || Number.isFinite(value.scale)) &&
    (value.value == null || Number.isSafeInteger(value.value)) &&
    (value.value2 == null || Number.isSafeInteger(value.value2))
  )
}

function isEffectCarrier(value: unknown, isSetTier: boolean): boolean {
  return (
    isRecord(value) &&
    isEffectCarrierLine(value) &&
    (isSetTier || (typeof value.slug === 'string' && slugFromPathSegment(value.slug) !== null)) &&
    typeof value.name === 'string' &&
    (value.lines === undefined ||
      (Array.isArray(value.lines) && value.lines.every(isEffectCarrierLine))) &&
    (!isSetTier || Number.isSafeInteger(value.equipped_count))
  )
}

function isEffectCarrierPage(value: unknown, key: string, isSetTier = false): boolean {
  return (
    isRecord(value) &&
    Number.isSafeInteger(value.total) &&
    Number.isSafeInteger(value.limit) &&
    Number.isSafeInteger(value.offset) &&
    Array.isArray(value[key]) &&
    value[key].every((carrier: unknown) => isEffectCarrier(carrier, isSetTier))
  )
}

function isTierStep(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.slug === 'string' &&
    slugFromPathSegment(value.slug) !== null &&
    typeof value.name === 'string' &&
    Number.isSafeInteger(value.rank)
  )
}

function hasEffectDetailFields(value: unknown): value is ServedEffectDetail {
  return (
    isRecord(value) &&
    Array.isArray(value.notes) &&
    value.notes.every(isApiNote) &&
    typeof value.slug === 'string' &&
    slugFromPathSegment(value.slug) !== null &&
    typeof value.name === 'string' &&
    (value.kind === 'effect' || value.kind === 'stat' || value.kind === 'group') &&
    (value.category == null || typeof value.category === 'string') &&
    (value.verbose_name_template === null || typeof value.verbose_name_template === 'string') &&
    (value.description_template == null || typeof value.description_template === 'string') &&
    (value.wiki_url == null || typeof value.wiki_url === 'string') &&
    (value.default_value == null || Number.isSafeInteger(value.default_value)) &&
    (value.default_value2 == null || Number.isSafeInteger(value.default_value2)) &&
    (value.tier == null ||
      (isRecord(value.tier) &&
        typeof value.tier.group === 'string' &&
        Number.isSafeInteger(value.tier.rank) &&
        Array.isArray(value.tier.steps) &&
        value.tier.steps.every(isTierStep))) &&
    Array.isArray(value.bonuses) &&
    value.bonuses.every(
      (bonus: unknown) =>
        isRecord(bonus) &&
        (bonus.target_kind === 'stat' || bonus.target_kind === 'group') &&
        Number.isSafeInteger(bonus.amount_from) &&
        (bonus.bonus_type == null || typeof bonus.bonus_type === 'string') &&
        (bonus.constant == null || Number.isSafeInteger(bonus.constant)) &&
        Number.isFinite(bonus.scale) &&
        typeof bonus.rounding === 'string',
    ) &&
    Array.isArray(value.damage) &&
    value.damage.every(isApiEffectDamage) &&
    isEffectCarrierPage(value.items, 'items') &&
    isEffectCarrierPage(value.augments, 'augments') &&
    isEffectCarrierPage(value.set_tiers, 'set_tiers', true)
  )
}

function carrierLine(value: ServedCarrierLine, path: string, prefix: string): ApiEffectCarrierLine {
  const line = toApiEffect(value.line, path, prefix + 'line.')
  const { effect, bonuses, ...fields } = value
  const mapped = {
    ...fields,
    line,
    ...(bonuses !== undefined && { bonuses: bonuses && effectBonuses(bonuses, path, prefix) }),
  }
  if (effect === undefined || effect === null || typeof effect === 'string') {
    if (value.effect_slug != null) apiSlug(value.effect_slug, path, prefix + 'effect_slug')
    return {
      ...mapped,
      effect,
      ...(effect === null ? { effect_id: null, effect_slug: null } : {}),
    }
  }
  const { name, slug } = apiReference(effect, path, prefix + 'effect.')
  return {
    ...mapped,
    effect: name,
    effect_slug: slug,
    ...('id' in effect ? { effect_id: effect.id } : {}),
  }
}

function carrier(
  value: ServedCarrier,
  path: string,
  prefix: string,
): Omit<ApiEffectCarrier, 'slug'> {
  return {
    ...carrierLine(value, path, prefix),
    name: value.name,
    ...(value.lines && {
      lines: value.lines.map((entry, index) =>
        carrierLine(entry, path, `${prefix}lines[${index}].`),
      ),
    }),
  }
}

export function toApiEffectDetail(
  value: ServedEffectDetail,
  path: string,
  prefix = '',
): ApiEffectDetail {
  return {
    ...value,
    bonuses: value.bonuses.map((bonus, index) => ({
      ...bonus,
      target: apiName(bonus.target, path, `${prefix}bonuses[${index}].target`),
    })),
    items: {
      ...value.items,
      items: value.items.items.map((item, index) => ({
        ...carrier(item, path, `${prefix}items.items[${index}].`),
        slug: item.slug,
      })),
    },
    augments: {
      ...value.augments,
      augments: value.augments.augments.map((augment, index) => ({
        ...carrier(augment, path, `${prefix}augments.augments[${index}].`),
        slug: augment.slug,
      })),
    },
    set_tiers: {
      ...value.set_tiers,
      set_tiers: value.set_tiers.set_tiers.map(({ set, ...tier }, index) => {
        const field = `${prefix}set_tiers.set_tiers[${index}].`
        const identity =
          set === undefined
            ? {
                slug: apiSlug(tier.set_slug, path, field + 'set_slug'),
                name: apiName(tier.set_name, path, field + 'set_name'),
              }
            : apiReference(set, path, field + 'set.')
        return {
          ...carrier(tier, path, field),
          equipped_count: tier.equipped_count,
          set_slug: identity.slug,
          set_name: identity.name,
          ...(set && 'id' in set ? { set_id: set.id } : {}),
        }
      }),
    },
  }
}

export function effectDetailResponseError(
  value: unknown,
  path: string,
  prefix = '',
): string | null {
  if (!hasEffectDetailFields(value)) return `Invalid effect detail for ${path}`
  return responseErrorMessage(() => toApiEffectDetail(value, path, prefix))
}

export function isApiEffectDetail(value: unknown): value is ServedEffectDetail {
  return effectDetailResponseError(value, '/v1/effects') === null
}

export function statBonusFilterValue(statName: string, bonusType?: string): string {
  return bonusType ? `${statName}:${bonusType}` : statName
}
