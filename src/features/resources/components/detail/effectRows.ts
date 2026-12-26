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
import type { MatchEvidence } from '../../queries/matchEvidence'
import type { Note } from '../../queries/notes'
import { effectValue, itemEnhancementRow, type ItemEnhancementRow } from './structuredRows'
import { EMPTY_SOCKET_PICKS, type SocketPicks } from './socketPicks'
import { slotName } from './slotName'
import type { MatchKind } from './MatchLegend'
import { matchEvidenceKinds } from './matchKinds'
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
  hasBonusFilter: boolean
  key: string
  name: string
  type: string | null
  value: string
  effect: Effect | null
  enhancement: ItemEnhancementRow | null
  headingKind: 'set' | 'tier' | 'sockets' | null
  socketKey?: string
  socket?: {
    matchParameters?: ApiQueryParameters
    definition: Socket
    choiceAddress: SocketChoiceAddress | null
    displayName: string
    groupHeading: string
    isEmpty: boolean
    description: string | null
    augmentSlug: Slug | null
  }
  matchKinds?: readonly MatchKind[]
  bonusCount?: number
  isMatch: boolean
}
export function isChoiceLine(row: EffectRow): row is ChoiceLineRow {
  return row.choicePart !== null && CHOICE_LEVELS[row.choicePart] === 'line'
}

export function effectRowMatchKinds(row: EffectRow): readonly MatchKind[] {
  if (!row.isMatch) return []
  if (row.socket?.isEmpty) return ['available']
  return row.matchKinds ?? [row.hasBonusFilter ? 'bonus' : 'set']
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
): {
  nameRow: { choicePart: Exclude<ChoicePart, ChoiceLinePart>; name: string }
  lineRows: ChoiceLineRow[]
} {
  const { name, effects, sets } = choice.kind === 'option' ? choice.option : choice.augment
  return {
    nameRow: { choicePart: 'name', name },
    lineRows: [
      ...effects.map((effect, position): ChoiceLineRow => ({
        ...toEffectRow(effect, Boolean(matched?.effects.includes(position))),
        key: `effect-${position}`,
        choicePart: 'effect',
      })),
      ...sets.map((set, position): ChoiceLineRow => {
        const matchKinds = matchEvidenceKinds(
          matched && {
            effects: [],
            sets: matched.sets.filter((match) => match.slug === set.slug),
            setTiers: matched.setTiers.filter((tier) => tier.setSlug === set.slug),
          },
        )
        return {
          ...setRow(set),
          key: `set-${position}`,
          choicePart: 'set',
          type: 'Set bonus',
          matchKinds,
          isMatch: matchKinds.length > 0,
        }
      }),
    ],
  }
}

export function itemSlotRows(
  item: Item,
  picks: SocketPicks = EMPTY_SOCKET_PICKS,
  itemMatch: ItemMatch | null = null,
  hasBonusFilter = false,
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
    hasBonusFilter,
    key: 'slots',
    name: '',
    type: null,
    value: '',
    effect: null,
    enhancement: null,
    headingKind: 'sockets',
    isMatch: false,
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
    const choiceRows = pick && socketChoiceRows(pick, matched)
    const matchedSetNames =
      matchedSlot?.first.matched.sets
        .filter((set) => set.name !== matchedSlot.first.name)
        .map((set) => set.name) ?? []
    const matchingSetLabel = matchedSetNames.length ? ` (${matchedSetNames.join(', ')})` : ''
    const displayName = slotName(options ?? socket)
    const matchKinds = matchEvidenceKinds(matched)
    const row: EffectRow = {
      ...baseRow,
      key,
      socketKey: key,
      headingKind: null,
      isMatch: Boolean(matchedSlot) || matchKinds.length > 0,
      matchKinds,
      name: socket.kind === 'augment_socket' ? `Empty ${displayName}` : displayName,
      ...choiceRows?.nameRow,
      socket: {
        matchParameters,
        definition: socket,
        choiceAddress:
          options?.optionSetSlug && options.options.length === 0
            ? null
            : socketChoiceAddress(socket, item.slug, options?.optionSetSlug),
        displayName,
        groupHeading,
        isEmpty: !choice,
        augmentSlug: pick?.kind === 'augment' ? pick.augment.slug : null,
        description: matchedSlot
          ? `can take ${matchedSlot.first.name}${matchingSetLabel}${matchedSlot.count > 1 ? ` and ${matchedSlot.count - 1} more` : ''}`
          : choice
            ? displayName
            : (options?.notCraftingReason ??
              (options?.optionSetSlug
                ? options.options.length
                  ? `${options.options.length} ${options.options.length === 1 ? 'choice' : 'choices'}`
                  : 'No choices served'
                : null)),
      },
    }
    return [
      row,
      ...(choiceRows?.lineRows.map((lineRow) => ({
        ...lineRow,
        hasBonusFilter: true,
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
      { ...baseRow, key: `slots-${key}`, name: group.name },
      ...group.slots.flatMap((slot) =>
        slotRows(slot, `socket-${slot.sortOrder}`, group.name, slot),
      ),
    ])
  })
}

function toEffectRow(effect: Effect, isMatch: boolean, prefix = ''): EffectRow {
  return {
    choicePart: null,
    notes: effect.notes,
    key: `${prefix}effect-${effect.slug}-${effect.sortOrder}`,
    itemName: '',
    modifiers: [],
    setSlug: null,
    hasBonusFilter: false,
    name: effect.name,
    type:
      effect.bonusType ??
      ([...new Set(effect.bonuses.map((bonus) => bonus.bonusType))].join(', ') || null),
    value: effectValue(effect) ?? '',
    effect,
    enhancement: null,
    headingKind: null,
    isMatch,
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
    hasBonusFilter: false,
    name: set.name,
    type: null,
    value: '',
    effect: null,
    enhancement: null,
    headingKind: null,
    isMatch: false,
  }
}

function setRows(setDetail: SetDetail, itemMatch: ItemMatch | null): EffectRow[] {
  const baseRow = setRow(setDetail)
  const rows: EffectRow[] = [
    {
      ...baseRow,
      headingKind: 'set',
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
        toEffectRow(
          effect,
          Boolean(
            itemMatch?.setTiers.some(
              (match) =>
                match.setSlug === setDetail.slug &&
                match.tier === tier.equippedCount &&
                match.effects.includes(position),
            ),
          ),
          `set-${setDetail.slug}-tier-${tier.equippedCount}-`,
        ),
      ),
    )
  }
  return rows
}
export function itemEffectRows({
  item,
  effects,
  itemMatch = null,
  hasBonusFilter = false,
  itemName = '',
  modifiers = [],
  onOpenItem,
}: {
  item?: Item
  effects: Effect[]
  itemMatch?: ItemMatch | null
  hasBonusFilter?: boolean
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
            isMatch: false,
            itemName,
            modifiers,
            setSlug: null,
            onOpenItem,
            hasBonusFilter,
          },
        ]
      : []
  return [
    ...enhancementRows,
    ...effects.map((effect, position) => ({
      ...toEffectRow(effect, itemMatch?.effects.includes(position) ?? false),
      itemName,
      modifiers,
      setSlug: null,
      onOpenItem,
      hasBonusFilter,
    })),
  ]
}
export function setEffectRows(
  setDetail: SetDetail,
  itemMatch: ItemMatch | null = null,
  onOpenItem?: (slug: Slug, name: string) => void,
  hasBonusFilter = false,
): EffectRow[] {
  return setRows(setDetail, itemMatch).map((row) => ({
    ...row,
    itemName: setDetail.name,
    modifiers: [],
    setSlug: setDetail.slug,
    onOpenItem,
    hasBonusFilter,
  }))
}
