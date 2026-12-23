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
import { socketChoiceAddress, type SocketChoiceAddress } from '../../queries/socketChoices'
import type { MatchEvidence } from '../../queries/matchEvidence'
import type { Note } from '../../queries/notes'
import { effectValue, itemEnhancementRow, type ItemEnhancementRow } from './structuredRows'
import { EMPTY_SOCKET_PICKS, type SocketPicks } from './socketPicks'
import { titleCasedSlotLabel } from './titleCasedSlotLabel'
import type { MatchKind } from './MatchLegend'
import { matchEvidenceKinds } from './matchKinds'
export interface EffectRow {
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
    name: (slot: ItemSlot) => titleCasedSlotLabel(slot.label),
  },
  crafting_slot: {
    collection: 'craftingSlots',
    heading: (slot: ItemSlot) => slot.craftingSystem?.name ?? 'Crafting',
    name: (slot: ItemSlot) => slot.name ?? titleCasedSlotLabel(slot.label),
  },
  random_effect: {
    collection: 'randomEffects',
    heading: () => 'Random effects',
    name: (slot: ItemSlot) => titleCasedSlotLabel(slot.label),
  },
} satisfies Record<
  Socket['kind'],
  {
    collection: 'augmentSockets' | 'craftingSlots' | 'randomEffects'
    heading: (slot: ItemSlot) => string
    name: (slot: ItemSlot) => string
  }
>

export function itemSlotRows(
  item: Item,
  picks: SocketPicks = EMPTY_SOCKET_PICKS,
  itemMatch: ItemMatch | null = null,
  hasBonusFilter = false,
  pickedMatches: ReadonlyMap<string, MatchEvidence | null> = new Map(),
  matchParameters: ApiQueryParameters = {},
): EffectRow[] {
  const baseRow: EffectRow = {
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
    const matched = pickedMatches.get(key)
    const matchedSetNames =
      matchedSlot?.first.matched.sets
        .filter((set) => set.name !== matchedSlot.first.name)
        .map((set) => set.name) ?? []
    const matchingSetLabel = matchedSetNames.length ? ` (${matchedSetNames.join(' · ')})` : ''
    const effects = choice?.effects ?? []
    const displayName = options ? declaration.name(options) : titleCasedSlotLabel(socket.label)
    const setNames =
      pick?.kind === 'option'
        ? pick.option.setNames
        : pick?.augment.setBonusName
          ? [pick.augment.setBonusName]
          : []
    const effectRow =
      effects.length === 1 ? toEffectRow(effects[0], Boolean(matched?.effects.includes(0))) : null
    const isSetBonus = effects.length === 0 && setNames.length > 0
    const matchKinds = matchEvidenceKinds(matched ?? null)
    const row: EffectRow = {
      ...baseRow,
      ...effectRow,
      itemName: item.name,
      key,
      socketKey: key,
      headingKind: null,
      isMatch: Boolean(matchedSlot) || matchKinds.length > 0,
      matchKinds,
      name:
        choice?.name ??
        (socket.kind === 'augment_socket' ? `Empty ${displayName} Augment Slot` : displayName),
      type: effectRow?.type ?? (isSetBonus ? 'Set bonus' : null),
      value: effectRow?.value ?? (isSetBonus ? '—' : ''),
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
      ...(effects.length > 1
        ? effects.map((effect, position) => ({
            ...toEffectRow(effect, Boolean(matched?.effects.includes(position))),
            hasBonusFilter: true,
            key: `${key}/effect-${position}`,
            socketKey: key,
            itemName: item.name,
          }))
        : []),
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

export function toEffectRow(effect: Effect, isMatch: boolean, prefix = ''): EffectRow {
  return {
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
function setRows(setDetail: SetDetail, itemMatch: ItemMatch | null): EffectRow[] {
  const rows: EffectRow[] = [
    {
      key: `set-${setDetail.slug}`,
      notes: [],
      itemName: '',
      modifiers: [],
      setSlug: setDetail.slug,
      hasBonusFilter: false,
      name: setDetail.name,
      type: null,
      value: '',
      effect: null,
      enhancement: null,
      headingKind: 'set',
      bonusCount: setDetail.tiers.reduce((count, tier) => count + tier.effects.length, 0),
      isMatch: false,
    },
  ]
  for (const tier of setDetail.tiers) {
    rows.push({
      key: `set-${setDetail.slug}-tier-${tier.equippedCount}`,
      notes: [],
      itemName: '',
      modifiers: [],
      setSlug: setDetail.slug,
      hasBonusFilter: false,
      name: `${tier.equippedCount} pieces`,
      type: null,
      value: '',
      effect: null,
      enhancement: null,
      headingKind: 'tier',
      isMatch: false,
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
