import {
  API_RESPONSE_ERROR,
  ApiError,
  assertApiResponseFields,
  slugFromPathSegment,
  type ApiSearchChoice,
  type ApiSearchSlot,
  type ApiItemReason,
  type ApiItemSearchEvidence,
  type Slug,
} from '../../../lib/api'
import { toMatchEvidence, type MatchEvidence } from './matchEvidence'

type SearchChoice = { name: string } & (
  { kind: 'augment'; slug: Slug } | { kind: 'option'; optionSetSlug: Slug; position: number }
)

export interface SearchSlot {
  sortOrder: number
  count: number
  first: SearchChoice
}

export interface ItemSearchEvidence extends MatchEvidence {
  fields: string[]
  words: string[]
  augmentSockets: SearchSlot[]
  craftingSlots: SearchSlot[]
  randomEffects: SearchSlot[]
}

type ReasonSource = ApiItemReason['source']
type ChoiceSource = Extract<ReasonSource, { kind: 'choice' }>
export interface ItemReason extends Omit<ApiItemReason, 'source'> {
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

export function toSearchSlot(slot: ApiSearchSlot, prefix: string): SearchSlot {
  assertApiResponseFields(slot, path, { first: 'nullable-object' }, prefix)
  if (!Number.isSafeInteger(slot.count) || slot.count < 1) invalidField(prefix + 'count')
  return {
    sortOrder: position(slot.sort_order, prefix + 'sort_order'),
    count: slot.count,
    first: toSearchChoice(slot.first, prefix + 'first.'),
  }
}

function toReasonSource(source: ReasonSource, prefix: string): ItemReason['source'] {
  assertApiResponseFields(source, path, { kind: 'string' }, prefix)
  switch (source.kind) {
    case 'field':
      assertApiResponseFields(source, path, { path: 'string' }, prefix)
      if (!source.path.startsWith('/')) invalidField(prefix + 'path')
      return source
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
    ...reason,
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
    words: strings(search.words, prefix + 'words'),
    fields: search.fields,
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
