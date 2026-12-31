import { countLabel } from './countLabel'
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
import {
  itemChoiceKey,
  type ItemSearchEvidence,
  type ChoiceSlot,
} from '../../queries/itemSearchEvidence'
import type { MatchEvidence } from '../../queries/matchEvidence'
import type { Note } from '../../queries/notes'
import { effectValue, itemEnhancementRow, type ItemEnhancementRow } from './structuredRows'
import { EMPTY_SOCKET_PICKS, type SocketPicks } from './socketPicks'
import type { NameCard } from './cardReferences'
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
  craftingSystem?: EntityReference | null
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
    card: NameCard
  }
  matchingNames?: string[]
  hasMatch?: boolean
  filterValues?: readonly string[]
  hasMatchingTier?: boolean
  bonusCount?: number
}
export function isChoiceLine(row: EffectRow): row is ChoiceLineRow {
  return row.choicePart !== null && CHOICE_LEVELS[row.choicePart] === 'line'
}

function matchedFilters(match?: ItemMatch | null): ItemMatch['reasons'][number]['filters'] {
  return match?.reasons.flatMap((reason) => reason.filters) ?? []
}

function matchedBonusValues(match?: ItemMatch | null): string[] {
  return matchedFilters(match).flatMap((filter) =>
    filter.filter === 'bonus' ? [filter.value] : [],
  )
}

function choicesMeetingFilters(
  match: ItemMatch | null,
  slot: Socket['kind'],
  matchedSlot: ChoiceSlot,
): ChoiceSlot['first'][] {
  const choices =
    match?.reasons.flatMap(({ filters, source, matchingNames }) =>
      filters.length &&
      source.kind === 'choice' &&
      source.slot === slot &&
      source.sortOrder === matchedSlot.sortOrder
        ? [
            itemChoiceKey(source.choice) === itemChoiceKey(matchedSlot.first)
              ? matchedSlot.first
              : { ...source.choice, matchingNames },
          ]
        : [],
    ) ?? []
  return choices.length ? choices : [matchedSlot.first]
}

function isNamePrinted(name: string, normalizedText: string): boolean {
  return searchText(name).words.every((word) => normalizedText.includes(word))
}

function hiddenNames(names: string[], text: string): string[] {
  if (!names.length) return []
  const printed = searchText(text).normalized
  return [...new Set(names)].filter((name) => !isNamePrinted(name, printed))
}

function slotDescription(
  filter?: { count: number; choices: ChoiceSlot['first'][] },
  search?: ChoiceSlot,
): string | null {
  const label = (choice: ChoiceSlot['first'], names = choice.matchingNames): string =>
    names.length ? `${choice.name}: ${names.join(', ')}` : choice.name
  const more = (count: number): string => (count > 0 ? ` and ${count} more` : '')
  const isSearchChoice = (choice: ChoiceSlot['first']): boolean =>
    search !== undefined && itemChoiceKey(choice) === itemChoiceKey(search.first)
  const sharedChoice = filter?.choices.find(isSearchChoice)
  const otherChoices = filter?.choices.filter((choice) => !isSearchChoice(choice)) ?? []
  const parts = []
  if (search) {
    const names = [
      ...new Set([...search.first.matchingNames, ...(sharedChoice?.matchingNames ?? [])]),
    ]
    const hasOwnFilterCount = sharedChoice && !otherChoices.length && filter?.count !== search.count
    parts.push(
      label(search.first, names) +
        (hasOwnFilterCount
          ? ` (${search.count} search, ${filter?.count} filter)`
          : more(search.count - 1)),
    )
  }
  if (filter && otherChoices.length)
    parts.push(
      otherChoices.map((choice) => label(choice)).join(', ') +
        more(filter.count - filter.choices.length),
    )
  return parts.length ? `can take ${parts.join(', ')}` : null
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

export interface ChoiceNameRow {
  choicePart: Exclude<ChoicePart, ChoiceLinePart>
  name: string
  filterValues: readonly string[]
  card: NameCard
}

function socketChoiceCard(choice: SocketChoice): NameCard {
  return choice.kind === 'augment'
    ? { kind: 'augment', slug: choice.augment.slug }
    : { cardless: 'fixedOption' }
}

export function socketChoiceRows(
  choice: SocketChoice,
  matched: MatchEvidence | null,
  { itemName, onOpenItem }: Pick<EffectRow, 'itemName' | 'onOpenItem'>,
  words: readonly string[] = [],
): {
  nameRow: ChoiceNameRow
  lineRows: ChoiceLineRow[]
} {
  const { name, effects, sets } = choice.kind === 'option' ? choice.option : choice.augment
  return {
    nameRow: {
      card: socketChoiceCard(choice),
      choicePart: 'name',
      name,
      filterValues: matched?.bonuses?.map((hit) => hit.value) ?? [],
    },
    lineRows: [
      ...effects.map((effect, position): ChoiceLineRow => ({
        ...toEffectRow(effect, position, { matched, words, isChoice: true }),
        key: `effect-${position}`,
        choicePart: 'effect',
        itemName,
        onOpenItem,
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
          itemName,
          onOpenItem,
          type: 'Set bonus',
          hasMatch,
          filterValues: [
            ...(hasMatch && (isDirect || !bonuses.length) ? [set.name] : []),
            ...bonuses,
          ],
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
  const chosenFilters = [matchParameters.bonus, matchParameters.set].flatMap((values) =>
    values === undefined ? [] : [values].flat().map(String),
  )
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
    const choiceRows =
      pick && socketChoiceRows(pick, matched, { itemName: item.name, onOpenItem }, search?.words)
    const searchSlot = pick ? undefined : slotHit
    const displayName = slotName(options ?? socket)
    const filterChoices = matchedSlot
      ? choicesMeetingFilters(itemMatch, socket.kind, matchedSlot)
      : []
    const filters = filterChoices.flatMap((filterChoice) => {
      const printedChoice = searchText(filterChoice.name).normalized
      return [
        ...filterChoice.matchingNames,
        ...matchedFilters(itemMatch)
          .map((filter) => filter.value)
          .filter((value) => isNamePrinted(value, printedChoice)),
      ]
    })
    if (matchedSlot) filters.push(...matchedSlot.first.matched.sets.map((set) => set.name))
    const printedSearchChoice = searchSlot
      ? searchText([searchSlot.first.name, ...searchSlot.first.matchingNames].join(' ')).normalized
      : ''
    const doesSearchExplainFilter =
      searchSlot?.words.length &&
      filters.length > 0 &&
      [...filters, ...chosenFilters].every((value) => {
        const { words } = searchText(value)
        return (
          isNamePrinted(value, printedSearchChoice) &&
          searchSlot.words.every((word) => words.includes(word))
        )
      })
    const { card, ...nameRow } = choiceRows?.nameRow ?? { card: { cardless: 'emptySlot' } as const }
    const row: EffectRow = {
      ...baseRow,
      onOpenItem,
      key,
      socketKey: key,
      headingKind: null,
      filterValues: filters,
      name: socket.kind === 'augment_socket' ? `Empty ${displayName}` : displayName,
      ...nameRow,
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
        card,
        description:
          slotDescription(
            matchedSlot && !doesSearchExplainFilter
              ? { count: matchedSlot.count, choices: filterChoices }
              : undefined,
            searchSlot,
          ) ??
          (choice
            ? displayName
            : (options?.notCraftingReason ??
              (options?.optionSetSlug
                ? options.options.length
                  ? countLabel(options.options.length, 'choice')
                  : 'No choices served'
                : null))),
      },
    }
    return [
      row,
      ...(choiceRows?.lineRows.map((lineRow) => ({
        ...lineRow,
        key: `${key}/${lineRow.key}`,
        socketKey: key,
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
      {
        ...baseRow,
        key: `slots-${key}`,
        name: group.name,
        craftingSystem:
          group.slots[0].kind === 'crafting_slot' ? group.slots[0].craftingSystem : null,
        onOpenItem,
      },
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
  const matchesEffect = (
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
  const effectMatchNames = (evidence?: Pick<ItemMatch, 'effectNames'> | null): string[] =>
    evidence?.effectNames.find(
      (hit) =>
        hit.position === position &&
        (hit.kind === 'effect' ? !tier : hit.setSlug === tier?.setSlug && hit.tier === tier.count),
    )?.matchingNames ?? []
  const type =
    effect.bonusType ??
    ([...new Set(effect.bonuses.map((bonus) => bonus.bonusType))].join(', ') || null)
  const value = effectValue(effect) ?? ''
  const printedLine = `${effect.name} ${type ?? ''} ${value}`
  const bonusValues = matched?.bonuses?.filter(matchesEffect).map((hit) => hit.value) ?? []
  const hiddenFilterNames = effectMatchNames(itemMatch)
  if (matchesEffect(matched)) {
    bonusValues.push(
      ...matchedBonusValues(itemMatch).filter(
        (filter) => searchRanges(printedLine, searchText(filter.split(':')[0]).words).length,
      ),
    )
    if (!bonusValues.length && !hiddenFilterNames.length) bonusValues.push(effect.name)
  }
  const aliases = [
    ...effectMatchNames(search),
    ...hiddenFilterNames,
    ...(!itemMatch?.effectNames.length ? bonusValues : []),
  ]
  if (isChoice)
    for (const bonus of effect.bonuses) {
      if (searchRanges(bonus.statName, words).length) aliases.push(bonus.statName)
    }
  let typeHint: string | undefined
  if (words.length && (isChoice || matchesEffect(search))) {
    const visible = searchText(printedLine).normalized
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
  const matchingNames = hiddenNames(aliases, printedLine)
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
    filterValues: [...bonusValues, ...hiddenFilterNames],
    hasMatch:
      matchesEffect(matched) ||
      matchesEffect(search) ||
      !!matchingNames.length ||
      !!typeHint ||
      !!searchRanges(printedLine, words).length,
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
      filterValues: matched?.sets.some((set) => set.slug === setDetail.slug)
        ? [setDetail.name]
        : [],
      bonusCount: setDetail.tiers.reduce((count, tier) => count + tier.effects.length, 0),
    },
  ]
  for (const tier of setDetail.tiers) {
    rows.push({
      ...baseRow,
      key: `${baseRow.key}-tier-${tier.equippedCount}`,
      name: countLabel(tier.equippedCount, 'piece'),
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
