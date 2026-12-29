import {
  API_RESPONSE_ERROR,
  ApiError,
  assertApiResponseFields,
  slugFromPathSegment,
  type ApiSearchChoice,
  type ApiSearchSlot,
  type ApiMatchedSlot,
  type ApiEffectNames,
  type ApiItemReason,
  type ApiItemSearchEvidence,
  type Slug,
} from '../../../lib/api'
import { toMatchEvidence, type MatchEvidence } from './matchEvidence'

type SearchChoice = { name: string } & (
  { kind: 'augment'; slug: Slug } | { kind: 'option'; optionSetSlug: Slug; position: number }
)

export function itemChoiceKey(choice: SearchChoice): string {
  return choice.kind === 'augment'
    ? `augment:${choice.slug}`
    : `option:${choice.optionSetSlug}:${choice.position}`
}

export interface ChoiceSlot {
  sortOrder: number
  count: number
  first: SearchChoice & { matchingNames: string[] }
}

interface SearchSlot extends ChoiceSlot {
  words: string[]
}

export type EffectNames = { position: number; matchingNames: string[] } & (
  { kind: 'effect' } | { kind: 'set_tier'; setSlug: Slug; tier: number }
)

export interface ItemSearchEvidence extends MatchEvidence {
  effectNames: EffectNames[]
  fields: string[]
  words: string[]
  augmentSockets: SearchSlot[]
  craftingSlots: SearchSlot[]
  randomEffects: SearchSlot[]
}

type ReasonSource = ApiItemReason['source']
type ChoiceSource = Extract<ReasonSource, { kind: 'choice' }>
export interface ItemReason extends Omit<ApiItemReason, 'source' | 'matching_names'> {
  matchingNames: string[]
  source:
    | Exclude<ReasonSource, ChoiceSource>
    | { kind: 'choice'; slot: ChoiceSource['slot']; sortOrder: number; choice: SearchChoice }
}

const path = '/v1/items'
function invalidField(field: string): never {
  throw new ApiError(API_RESPONSE_ERROR, 0, `Invalid response for ${path}: ${field}`)
}

function position(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) invalidField(field)
  return value
}

function strings(values: string[], field: string): string[] {
  if (values.some((value) => typeof value !== 'string' || !value)) invalidField(field)
  return values
}

function toSearchChoice(choice: ApiSearchChoice, prefix: string): SearchChoice {
  assertApiResponseFields(choice, path, { kind: 'string', name: 'string' }, prefix)
  if (choice.kind === 'augment') {
    assertApiResponseFields(choice, path, { slug: 'string' }, prefix)
    if (!slugFromPathSegment(choice.slug)) invalidField(prefix + 'slug')
    return { kind: choice.kind, name: choice.name, slug: choice.slug }
  }
  if (choice.kind !== 'option') invalidField(prefix + 'kind')
  assertApiResponseFields(choice, path, { option_set_slug: 'string' }, prefix)
  if (!slugFromPathSegment(choice.option_set_slug)) invalidField(prefix + 'option_set_slug')
  return {
    kind: choice.kind,
    name: choice.name,
    optionSetSlug: choice.option_set_slug,
    position: position(choice.position, prefix + 'position'),
  }
}

export function toChoiceSlot(slot: ApiSearchSlot | ApiMatchedSlot, prefix: string): ChoiceSlot {
  assertApiResponseFields(slot, path, { first: 'nullable-object' }, prefix)
  if (!Number.isSafeInteger(slot.count) || slot.count < 1) invalidField(prefix + 'count')
  return {
    sortOrder: position(slot.sort_order, prefix + 'sort_order'),
    count: slot.count,
    first: {
      ...toSearchChoice(slot.first, prefix + 'first.'),
      matchingNames: matchingNames(slot.first, prefix + 'first.'),
    },
  }
}

function toSearchSlot(slot: ApiSearchSlot, prefix: string): SearchSlot {
  const mapped = toChoiceSlot(slot, prefix)
  assertApiResponseFields(slot, path, { words: 'array' }, prefix)
  if (!slot.words.length) invalidField(prefix + 'words')
  return {
    ...mapped,
    words: strings(slot.words, prefix + 'words'),
  }
}

function matchingNames(value: { matching_names: string[] }, prefix: string): string[] {
  assertApiResponseFields(value, path, { matching_names: 'array' }, prefix)
  return [...new Set(strings(value.matching_names, prefix + 'matching_names'))]
}

export function toEffectNames(values: ApiEffectNames[], prefix: string): EffectNames[] {
  return values.map((value, index) => {
    const field = `${prefix}effect_names[${index}].`
    assertApiResponseFields(value, path, { kind: 'string' }, field)
    const row = {
      position: position(value.position, field + 'position'),
      matchingNames: matchingNames(value, field),
    }
    if (value.kind === 'effect') return { ...row, kind: value.kind }
    if (value.kind !== 'set_tier') invalidField(field + 'kind')
    assertApiResponseFields(value, path, { set_slug: 'string' }, field)
    if (!slugFromPathSegment(value.set_slug)) invalidField(field + 'set_slug')
    if (!Number.isSafeInteger(value.tier) || value.tier < 1) invalidField(field + 'tier')
    return { ...row, kind: value.kind, setSlug: value.set_slug, tier: value.tier }
  })
}

const referenceFields = [
  [/^(\/quests\/\d+\/pack)\/name$/, '$1'],
  [/^(\/packs\/\d+)\/name$/, '$1'],
  [/^(\/sources\/\d+\/recipes\/\d+\/system)\/name$/, '$1'],
  [/^(\/augment_sockets\/\d+)\/slot_type\/name$/, '$1/label'],
  [/^(\/crafting_slots\/\d+)\/slot_type\/name$/, '$1/label'],
  [/^(\/random_effects\/\d+)\/slot_type\/name$/, '$1/label'],
] as const

function itemFieldPath(field: string): string {
  for (const [pattern, replacement] of referenceFields)
    if (pattern.test(field)) return field.replace(pattern, replacement)
  return field
}

function toReasonSource(source: ReasonSource, prefix: string): ItemReason['source'] {
  assertApiResponseFields(source, path, { kind: 'string' }, prefix)
  switch (source.kind) {
    case 'field':
      assertApiResponseFields(source, path, { path: 'string' }, prefix)
      if (!source.path.startsWith('/')) invalidField(prefix + 'path')
      return { ...source, path: itemFieldPath(source.path) }
    case 'set':
      assertApiResponseFields(source, path, { slug: 'string' }, prefix)
      if (!slugFromPathSegment(source.slug)) invalidField(prefix + 'slug')
      return source
    case 'effect':
      position(source.position, prefix + 'position')
      return source
    case 'choice':
      if (!['augment_socket', 'crafting_slot', 'random_effect'].includes(source.slot))
        invalidField(prefix + 'slot')
      return {
        kind: source.kind,
        slot: source.slot,
        sortOrder: position(source.sort_order, prefix + 'sort_order'),
        choice: toSearchChoice(source.choice, prefix + 'choice.'),
      }
    default:
      return invalidField(prefix + 'kind')
  }
}

export function toItemReason(reason: ApiItemReason, prefix: string): ItemReason {
  assertApiResponseFields(
    reason,
    path,
    { text: 'string', words: 'array', filters: 'array' },
    prefix,
  )
  for (const [index, filter] of reason.filters.entries()) {
    const field = `${prefix}filters[${index}].`
    assertApiResponseFields(filter, path, { filter: 'string', value: 'string' }, field)
    if (filter.filter !== 'bonus' && filter.filter !== 'set') invalidField(field + 'filter')
  }
  return {
    text: reason.text,
    filters: reason.filters,
    matchingNames: matchingNames(reason, prefix),
    words: strings(reason.words, prefix + 'words'),
    source: toReasonSource(reason.source, prefix + 'source.'),
  }
}

export function toItemSearchEvidence(
  search: ApiItemSearchEvidence,
  prefix: string,
): ItemSearchEvidence {
  assertApiResponseFields(
    search,
    path,
    {
      words: 'array',
      fields: 'array',
      effect_names: 'array',
      augment_sockets: 'array',
      crafting_slots: 'array',
      random_effects: 'array',
    },
    prefix,
  )
  if (!search.words.length) invalidField(prefix + 'words')
  if (strings(search.fields, prefix + 'fields').some((field) => !field.startsWith('/')))
    invalidField(prefix + 'fields')
  return {
    ...toMatchEvidence(search, path, prefix),
    effectNames: toEffectNames(search.effect_names, prefix),
    words: strings(search.words, prefix + 'words'),
    fields: search.fields.map(itemFieldPath),
    augmentSockets: search.augment_sockets.map((slot, index) =>
      toSearchSlot(slot, `${prefix}augment_sockets[${index}].`),
    ),
    craftingSlots: search.crafting_slots.map((slot, index) =>
      toSearchSlot(slot, `${prefix}crafting_slots[${index}].`),
    ),
    randomEffects: search.random_effects.map((slot, index) =>
      toSearchSlot(slot, `${prefix}random_effects[${index}].`),
    ),
  }
}
