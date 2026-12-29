import {
  apiDetailPath,
  apiName,
  assertApiResponseFields,
  ApiError,
  API_RESPONSE_ERROR,
  WHOLE_LIST_PAGE_LIMIT,
  fetchApiPage,
  type Slug,
  type ApiAugment,
  type ApiOptionRow,
  type ApiQueryParameters,
} from '../../../lib/api'
import {
  toAugmentSummary,
  toSlotOption,
  type AugmentSummary,
  type SlotOption,
  type ItemSlot,
} from './items'
import { toEntityReference } from './entityReferences'
import type { Socket } from './sockets'
import { mergedMatchEvidence } from './matchEvidence'

export type SocketChoice =
  | { kind: 'augment'; augment: AugmentSummary }
  | { kind: 'option'; position: number; option: SlotOption }

export type SocketChoiceAddress =
  | { kind: 'augment'; slotLabel: string; systemSlug: Slug | null }
  | {
      kind: 'option'
      slotLabel: string
      optionSetSlug: Slug
      itemSlug: Slug
      systemSlug: Slug | null
    }

export function socketChoiceAddress(
  socket: Socket,
  itemSlug: Slug,
  optionSetSlug: ItemSlot['optionSetSlug'] = null,
): SocketChoiceAddress | null {
  if (socket.kind === 'crafting_slot' && !socket.craftingSystem) return null
  const systemSlug = socket.craftingSystem?.slug ?? null
  if (optionSetSlug)
    return { kind: 'option', slotLabel: socket.label, optionSetSlug, itemSlug, systemSlug }
  if (socket.kind === 'random_effect') return null
  return { kind: 'augment', slotLabel: socket.label, systemSlug }
}

export function socketChoiceRequest(
  address: SocketChoiceAddress,
  searchQuery = '',
  parameters: ApiQueryParameters = {},
): { path: string; parameters: ApiQueryParameters } {
  const query = searchQuery.trim() || undefined
  const path = address.systemSlug
    ? `${apiDetailPath('crafting-systems', address.systemSlug)}/${address.kind === 'augment' ? 'augments' : 'options'}`
    : address.kind === 'augment'
      ? '/v1/augments'
      : '/v1/random-effects'
  return {
    path,
    parameters: {
      slot: address.kind === 'augment' || address.systemSlug ? address.slotLabel : undefined,
      option_set: address.kind === 'option' ? address.optionSetSlug : undefined,
      item: address.kind === 'option' ? address.itemSlug : undefined,
      sort: query ? undefined : ['min_level', 'name'],
      q: query,
      limit: WHOLE_LIST_PAGE_LIMIT,
      ...parameters,
    },
  }
}

export function socketChoiceKey(choice: SocketChoice): string {
  return choice.kind === 'augment' ? `augment-${choice.augment.slug}` : `option-${choice.position}`
}

export function socketMatchRequests(
  address: SocketChoiceAddress,
  parameters: ApiQueryParameters,
): ApiQueryParameters[] {
  const isIncluded = address.systemSlug
    ? parameters.include_crafting
    : address.kind === 'augment'
      ? parameters.include_color_augments
      : parameters.include_random_effects
  if (!isIncluded) return []
  return (['bonus', 'set'] as const).flatMap((key) => {
    const selected = parameters[key]
    const values = Array.isArray(selected)
      ? selected
      : typeof selected === 'string'
        ? [selected]
        : []
    return values.map((value) => ({
      [key]: [value],
      include_set_bonuses: parameters.include_set_bonuses,
    }))
  })
}

async function fetchSocketChoicePage(
  address: SocketChoiceAddress,
  searchQuery: string,
  parameters: ApiQueryParameters = {},
): Promise<SocketChoice[]> {
  const request = socketChoiceRequest(address, searchQuery, parameters)
  async function choiceRows<Row>(collection: string): Promise<Row[]> {
    const page = await fetchApiPage<Row, string>(request.path, collection, request.parameters)
    if (page.total !== page.rows.length) {
      const error = new ApiError(
        API_RESPONSE_ERROR,
        0,
        `Incomplete socket choices from ${request.path}: received ${page.rows.length} of ${page.total}`,
      )
      console.error(error)
      throw error
    }
    return page.rows
  }
  if (address.kind === 'augment') {
    const augments = await choiceRows<ApiAugment>('augments')
    return augments.map((row, index) => ({
      kind: 'augment',
      augment: toAugmentSummary(row, request.path, `augments[${index}].`),
    }))
  }
  const collection = address.systemSlug ? 'options' : 'random_effects'
  const options = await choiceRows<ApiOptionRow>(collection)
  return options.map((row, index) => {
    const prefix = `${collection}[${index}].`
    assertApiResponseFields(row, request.path, { position: 'number' }, prefix)
    apiName(row.slot, request.path, prefix + 'slot')
    toEntityReference(row.option_set, request.path, prefix + 'option_set.')
    return {
      kind: 'option',
      position: row.position,
      option: toSlotOption(row, request.path, prefix),
    }
  })
}

export async function fetchSocketChoices(
  address: SocketChoiceAddress,
  searchQuery: string,
  parameters: ApiQueryParameters = {},
): Promise<SocketChoice[]> {
  const requests = socketMatchRequests(address, parameters)
  const [choices, ...matches] = await Promise.all([
    fetchSocketChoicePage(address, searchQuery),
    ...requests.map((request) => fetchSocketChoicePage(address, searchQuery, request)),
  ])
  const evidence = new Map<string, NonNullable<AugmentSummary['matched']>[]>()
  for (const [index, page] of matches.entries())
    for (const choice of page) {
      const bonus = requests[index].bonus
      const value = Array.isArray(bonus) ? bonus[0] : undefined
      const matched = choice.kind === 'augment' ? choice.augment.matched : choice.option.matched
      if (matched)
        evidence.set(socketChoiceKey(choice), [
          ...(evidence.get(socketChoiceKey(choice)) ?? []),
          value
            ? {
                ...matched,
                bonuses: [{ value, effects: matched.effects, setTiers: matched.setTiers }],
              }
            : matched,
        ])
    }
  return choices.map((choice) => {
    const matched = evidence.has(socketChoiceKey(choice))
      ? mergedMatchEvidence(evidence.get(socketChoiceKey(choice))!)
      : null
    return choice.kind === 'augment'
      ? { ...choice, augment: { ...choice.augment, matched } }
      : { ...choice, option: { ...choice.option, matched } }
  })
}
