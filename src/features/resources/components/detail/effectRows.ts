import {
  type Effect,
  type Item,
  type ItemSlot,
  type ItemMatch,
  type ResourceModifier,
} from '../../queries/items'
import type { Slug, ApiQueryParameters } from '../../../../lib/api'
import { AUGMENT_SYMBOL_BY_SLOT, augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import type { SetDetail } from '../../queries/sets'

import type { Socket } from '../../queries/sockets'
import {
  socketChoiceAddress,
  type SocketChoice,
  type SocketChoiceAddress,
} from '../../queries/socketChoices'
import type { EntityReference } from '../../queries/entityReferences'
import type { ItemSearchEvidence, SearchSlot, ChoiceSlot } from '../../queries/itemSearchEvidence'
import type { MatchEvidence } from '../../queries/matchEvidence'
import type { Note } from '../../queries/notes'
import { effectValue, itemEnhancementRow, type ItemEnhancementRow } from './structuredRows'
import { EMPTY_SOCKET_PICKS, type SocketPicks } from './socketPicks'
import { slotName } from './slotName'
import { searchRanges, searchText } from '../../../../lib/searchWords'
const CHOICE_LEVELS = { name: 'heading', effect: 'line', set: 'line' } as const
type ChoicePart = keyof typeof CHOICE_LEVELS
type ChoiceLinePart = {
  [Part in ChoicePart]: (typeof CHOICE_LEVELS)[Part] extends 'line' ? Part : never
}[ChoicePart]
export type ChoiceLineRow = EffectRow & { choicePart: ChoiceLinePart }

export interface EffectRow {
  choicePart: ChoicePart | null
  notes: readonly Note[]
  itemName: string
  modifiers: ResourceModifier[]
  setSlug: Slug | null
  onOpenItem?: (slug: Slug, name: string) => void
  key: string
  name: string
  type: string | null
  typeHint?: string
  value: string
  effect: Effect | null
  enhancement: ItemEnhancementRow | null
  headingKind: 'set' | 'tier' | 'sockets' | null
  socketKey?: string
  socket?: {
    searchWords?: readonly string[]
    matchParameters?: ApiQueryParameters
    definition: Socket
    choiceAddress: SocketChoiceAddress | null
    displayName: string
    groupHeading: string
    isEmpty: boolean
    description: string | null
    augmentSlug: Slug | null
  }
  matchingNames?: string[]
  hasMatch?: boolean
  searchWords?: readonly string[]
  hasMatchingTier?: boolean
  bonusCount?: number
}
export function isChoiceLine(row: EffectRow): row is ChoiceLineRow {
  return row.choicePart !== null && CHOICE_LEVELS[row.choicePart] === 'line'
}

function bonusFilters(match?: ItemMatch | null): string[] {
  return (
    match?.reasons.flatMap((reason) =>
      reason.filters.flatMap((filter) => (filter.filter === 'bonus' ? [filter.value] : [])),
    ) ?? []
  )
}

function withFilters(words: readonly string[] = [], values: string[]): readonly string[] {
  return values.length ? [...words, ...searchText(values.join(' ')).words] : words
}

function hiddenNames(names: string[], text: string): string[] {
  if (!names.length) return []
  const shown = searchText(text).normalized
  return [...new Set(names)].filter((name) =>
    searchText(name).words.some((word) => !shown.includes(word)),
  )
}

function sameChoice(first: ChoiceSlot['first'], second: ChoiceSlot['first']): boolean {
  return first.kind === 'augment'
    ? second.kind === 'augment' && first.slug === second.slug
    : second.kind === 'option' &&
        first.optionSetSlug === second.optionSetSlug &&
        first.position === second.position
}

function slotDescription(
  filter: ItemMatch['craftingSlots'][number] | undefined,
  search: SearchSlot | undefined,
  values: string[],
): string | null {
  const label = (name: string, names: string[]): string => {
    const hidden = hiddenNames(names, name)
    return hidden.length ? `${name}: ${hidden.join(', ')}` : name
  }
  const names = search?.first.matchingNames ?? []
  const more = (count: number): string => (count > 1 ? ` and ${count - 1} more` : '')
  if (filter && search && sameChoice(filter.first, search.first)) {
    const counts =
      filter.count === search.count
        ? more(filter.count)
        : ` (${search.count} search, ${filter.count} filter)`
    return `can take ${label(filter.first.name, [...names, ...values])}${counts}`
  }
  const choices = []
  if (search) choices.push(label(search.first.name, names) + more(search.count))
  if (filter) choices.push(label(filter.first.name, values) + more(filter.count))
  return choices.length ? `can take ${choices.join(', ')}` : null
}

function orderedItemSockets(sockets: readonly ItemSlot[]): ItemSlot[] {
  const symbolOrder = Object.values(AUGMENT_SYMBOL_BY_SLOT)
  const order = (socket: Socket): number => {
    const symbol = augmentSlotSymbol(
      socket.kind === 'augment_socket' ? 'standard' : 'crafting',
      socket.label,
    )
    const index = symbol ? symbolOrder.indexOf(symbol) : -1
    return index < 0 ? symbolOrder.length : index
  }
  return [...sockets].sort((left, right) => order(left) - order(right))
}
export const SLOT_ROW_DECLARATIONS = {
  augment_socket: {
    collection: 'augmentSockets',
    heading: () => 'Augment sockets',
  },
  crafting_slot: {
    collection: 'craftingSlots',
    heading: (slot: ItemSlot) => slot.craftingSystem?.name ?? 'Crafting',
  },
  random_effect: {
    collection: 'randomEffects',
    heading: () => 'Random effects',
  },
} satisfies Record<
  Socket['kind'],
  {
    collection: 'augmentSockets' | 'craftingSlots' | 'randomEffects'
    heading: (slot: ItemSlot) => string
  }
>

export function socketChoiceRows(
  choice: SocketChoice,
  matched: MatchEvidence | null,
  words: readonly string[] = [],
): {
  nameRow: {
    choicePart: Exclude<ChoicePart, ChoiceLinePart>
    name: string
    searchWords: readonly string[]
  }
  lineRows: ChoiceLineRow[]
} {
  const { name, effects, sets } = choice.kind === 'option' ? choice.option : choice.augment
  return {
    nameRow: {
      choicePart: 'name',
      name,
      searchWords: withFilters(words, matched?.bonuses?.map((hit) => hit.value) ?? []),
    },
    lineRows: [
      ...effects.map((effect, position): ChoiceLineRow => ({
        ...toEffectRow(effect, position, { matched, words, isChoice: true }),
        key: `effect-${position}`,
        choicePart: 'effect',
      })),
      ...sets.map((set, position): ChoiceLineRow => {
        const isDirect = matched?.sets.some((hit) => hit.slug === set.slug)
        const bonuses =
          matched?.bonuses
            ?.filter((hit) => hit.setTiers.some((tier) => tier.setSlug === set.slug))
            .map((hit) => hit.value) ?? []
        const hasMatch = isDirect || matched?.setTiers.some((tier) => tier.setSlug === set.slug)
        return {
          ...setRow(set),
          key: `set-${position}`,
          choicePart: 'set',
          type: 'Set bonus',
          hasMatch,
          searchWords: withFilters(words, [
            ...(hasMatch && (isDirect || !bonuses.length) ? [set.name] : []),
            ...bonuses,
          ]),
          matchingNames: hiddenNames(bonuses, set.name),
        }
      }),
    ],
  }
}

export function itemSlotRows(
  item: Item,
  picks: SocketPicks = EMPTY_SOCKET_PICKS,
  itemMatch: ItemMatch | null = null,
  pickedMatches: ReadonlyMap<string, MatchEvidence | null> = new Map(),
  matchParameters: ApiQueryParameters = {},
  onOpenItem?: EffectRow['onOpenItem'],
): EffectRow[] {
  const baseRow: EffectRow = {
    choicePart: null,
    notes: [],
    itemName: item.name,
    modifiers: [],
    setSlug: null,
    key: 'slots',
    name: '',
    type: null,
    value: '',
    effect: null,
    enhancement: null,
    headingKind: 'sockets',
  }
  function slotRows(
    socket: Socket,
    key: string,
    groupHeading: string,
    options?: ItemSlot,
  ): EffectRow[] {
    const declaration = SLOT_ROW_DECLARATIONS[socket.kind]
    const pick = picks.get(key)
    const matchedSlot =
      !pick && options
        ? itemMatch?.[declaration.collection].find((match) => match.sortOrder === options.sortOrder)
        : undefined
    const choice = pick?.kind === 'option' ? pick.option : pick?.augment
    const matched = pickedMatches.get(key) ?? null
    const search = itemMatch?.search
    const slotHit = options
      ? search?.[declaration.collection].find((hit) => hit.sortOrder === options.sortOrder)
      : undefined
    const choiceRows = pick && socketChoiceRows(pick, matched, search?.words)
    const searchSlot = pick ? undefined : slotHit
    const displayName = slotName(options ?? socket)
    const filters: string[] = []
    if (matchedSlot) {
      const { first } = matchedSlot
      filters.push(...first.matched.sets.map((set) => set.name))
      if (first.matched.effects.length || first.matched.setTiers.length) {
        const bonuses = bonusFilters(itemMatch)
        filters.push(
          ...(bonuses.length === 1
            ? bonuses
            : itemMatch!.reasons.flatMap((reason) =>
                reason.source.kind === 'choice' && sameChoice(reason.source.choice, first)
                  ? reason.filters.map((filter) => filter.value)
                  : [],
              )),
        )
      }
    }
    const row: EffectRow = {
      ...baseRow,
      key,
      socketKey: key,
      headingKind: null,
      searchWords: withFilters(search?.words, filters),
      name: socket.kind === 'augment_socket' ? `Empty ${displayName}` : displayName,
      ...choiceRows?.nameRow,
      socket: {
        matchParameters,
        searchWords: slotHit?.words,
        definition: socket,
        choiceAddress:
          options?.optionSetSlug && options.options.length === 0
            ? null
            : socketChoiceAddress(socket, item.slug, options?.optionSetSlug),
        displayName,
        groupHeading,
        isEmpty: !choice,
        augmentSlug: pick?.kind === 'augment' ? pick.augment.slug : null,
        description:
          slotDescription(matchedSlot, searchSlot, filters) ??
          (choice
            ? displayName
            : (options?.notCraftingReason ??
              (options?.optionSetSlug
                ? options.options.length
                  ? `${options.options.length} ${options.options.length === 1 ? 'choice' : 'choices'}`
                  : 'No choices served'
                : null))),
      },
    }
    return [
      row,
      ...(choiceRows?.lineRows.map((lineRow) => ({
        ...lineRow,
        key: `${key}/${lineRow.key}`,
        onOpenItem,
        socketKey: key,
        itemName: item.name,
      })) ?? []),
      ...(choice?.grantedSockets.flatMap((grant, position) =>
        slotRows(grant, `${key}/grant-${position}`, groupHeading),
      ) ?? []),
    ]
  }
  return Object.values(SLOT_ROW_DECLARATIONS).flatMap((declaration) => {
    const groups = new Map<string, { name: string; slots: ItemSlot[] }>()
    for (const slot of orderedItemSockets(item[declaration.collection])) {
      const key =
        slot.kind === 'crafting_slot' ? (slot.craftingSystem?.slug ?? 'legacy') : slot.kind
      const group = groups.get(key) ?? { name: declaration.heading(slot), slots: [] }
      group.slots.push(slot)
      groups.set(key, group)
    }
    return [...groups].flatMap(([key, group]) => [
      { ...baseRow, key: `slots-${key}`, name: group.name, searchWords: itemMatch?.search?.words },
      ...group.slots.flatMap((slot) =>
        slotRows(slot, `socket-${slot.sortOrder}`, group.name, slot),
      ),
    ])
  })
}

interface EffectContext {
  matched?: MatchEvidence | null
  itemMatch?: ItemMatch | null
  search?: ItemSearchEvidence | null
  words?: readonly string[]
  isChoice?: boolean
  tier?: { setSlug: Slug; count: number }
}

function toEffectRow(
  effect: Effect,
  position: number,
  {
    itemMatch,
    matched = itemMatch,
    search = itemMatch?.search,
    words = search?.words ?? [],
    isChoice,
    tier,
  }: EffectContext,
): EffectRow {
  const prefix = tier ? `set-${tier.setSlug}-tier-${tier.count}-` : ''
  const includes = (
    evidence?: Pick<MatchEvidence, 'effects' | 'setTiers'> | null,
  ): boolean | undefined =>
    tier
      ? evidence?.setTiers.some(
          (hit) =>
            hit.setSlug === tier.setSlug &&
            hit.tier === tier.count &&
            hit.effects.includes(position),
        )
      : evidence?.effects.includes(position)
  const names = (evidence?: Pick<ItemMatch, 'effectNames'> | null): string[] =>
    evidence?.effectNames.find(
      (hit) =>
        hit.position === position &&
        (hit.kind === 'effect' ? !tier : hit.setSlug === tier?.setSlug && hit.tier === tier.count),
    )?.matchingNames ?? []
  const type =
    effect.bonusType ??
    ([...new Set(effect.bonuses.map((bonus) => bonus.bonusType))].join(', ') || null)
  const value = effectValue(effect) ?? ''
  const shown = `${effect.name} ${type ?? ''} ${value}`
  const filters = matched?.bonuses?.filter(includes).map((hit) => hit.value) ?? []
  const hidden = names(itemMatch)
  if (includes(matched)) {
    filters.push(
      ...bonusFilters(itemMatch).filter(
        (filter) => searchRanges(shown, searchText(filter.split(':')[0]).words).length,
      ),
    )
    if (!filters.length && !hidden.length) filters.push(effect.name)
  }
  const query = withFilters(words, [...filters, ...hidden])
  const aliases = [...names(search), ...hidden, ...(!itemMatch?.effectNames.length ? filters : [])]
  if (isChoice)
    for (const bonus of effect.bonuses) {
      if (searchRanges(bonus.statName, words).length) aliases.push(bonus.statName)
    }
  let typeHint: string | undefined
  if (words.length && (isChoice || includes(search))) {
    const visible = searchText(shown).normalized
    const missing = words.filter((word) => !visible.includes(word))
    if (missing.length) {
      const verbose = searchText(effect.verboseName).words
      if (type)
        typeHint = verbose.find(
          (word) =>
            word.startsWith(type.toLowerCase()) && missing.some((term) => word.includes(term)),
        )
      if (
        missing.some(
          (word) => !typeHint?.includes(word) && verbose.some((part) => part.includes(word)),
        )
      )
        aliases.push(effect.verboseName)
    }
  }
  const matchingNames = hiddenNames(aliases, shown)
  return {
    choicePart: null,
    notes: effect.notes,
    key: `${prefix}effect-${effect.slug}-${effect.sortOrder}`,
    itemName: '',
    modifiers: [],
    setSlug: null,
    name: effect.name,
    type,
    value,
    typeHint,
    effect,
    enhancement: null,
    headingKind: null,
    matchingNames,
    searchWords: query,
    hasMatch:
      includes(matched) ||
      includes(search) ||
      !!matchingNames.length ||
      !!typeHint ||
      !!searchRanges(shown, words).length,
  }
}
function setRow(set: EntityReference): EffectRow {
  return {
    choicePart: null,
    key: `set-${set.slug}`,
    notes: [],
    itemName: '',
    modifiers: [],
    setSlug: set.slug,
    name: set.name,
    type: null,
    value: '',
    effect: null,
    enhancement: null,
    headingKind: null,
  }
}

function setRows(
  setDetail: SetDetail,
  matched: MatchEvidence | null,
  search: ItemSearchEvidence | null,
  itemMatch?: ItemMatch | null,
): EffectRow[] {
  const baseRow = setRow(setDetail)
  const rows: EffectRow[] = [
    {
      ...baseRow,
      headingKind: 'set',
      searchWords: withFilters(
        search?.words,
        matched?.sets.some((set) => set.slug === setDetail.slug) ? [setDetail.name] : [],
      ),
      bonusCount: setDetail.tiers.reduce((count, tier) => count + tier.effects.length, 0),
    },
  ]
  for (const tier of setDetail.tiers) {
    rows.push({
      ...baseRow,
      key: `${baseRow.key}-tier-${tier.equippedCount}`,
      name: `${tier.equippedCount} pieces`,
      headingKind: 'tier',
    })
    rows.push(
      ...tier.effects.map((effect, position) =>
        toEffectRow(effect, position, {
          matched,
          search,
          itemMatch,
          isChoice: !itemMatch || !search?.sets.some((set) => set.slug === setDetail.slug),
          tier: { setSlug: setDetail.slug, count: tier.equippedCount },
        }),
      ),
    )
  }
  rows[0].hasMatchingTier = rows.some((row) => row.hasMatch)
  return rows
}
export function itemEffectRows({
  item,
  effects,
  itemMatch = null,
  itemName = '',
  modifiers = [],
  onOpenItem,
}: {
  item?: Item
  effects: Effect[]
  itemMatch?: ItemMatch | null
  itemName?: string
  modifiers?: ResourceModifier[]
  onOpenItem?: (slug: Slug, name: string) => void
}): EffectRow[] {
  const enhancement = item ? itemEnhancementRow(item) : null
  const enhancementRows: EffectRow[] =
    enhancement && item
      ? [
          {
            choicePart: null,
            key: `item-enhancement-${item.slug}`,
            notes: [],
            name: enhancement.name,
            type: enhancement.type,
            value: enhancement.value,
            effect: null,
            enhancement,
            headingKind: null,
            searchWords: itemMatch?.search?.words,
            hasMatch: itemMatch?.search?.fields.includes('/enhancement_bonus'),
            itemName,
            modifiers,
            setSlug: null,
            onOpenItem,
          },
        ]
      : []
  return [
    ...enhancementRows,
    ...effects.map((effect, position) => ({
      ...toEffectRow(effect, position, { itemMatch }),
      itemName,
      modifiers,
      setSlug: null,
      onOpenItem,
    })),
  ]
}
export function setEffectRows(
  setDetail: SetDetail,
  matched: MatchEvidence | null = null,
  onOpenItem?: (slug: Slug, name: string) => void,
  search: ItemSearchEvidence | null = null,
  itemMatch?: ItemMatch | null,
): EffectRow[] {
  return setRows(setDetail, matched, search, itemMatch).map((row) => ({
    ...row,
    itemName: setDetail.name,
    modifiers: [],
    setSlug: setDetail.slug,
    onOpenItem,
  }))
}
