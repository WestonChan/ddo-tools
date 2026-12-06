import {
  itemSlots,
  type Effect,
  type Item,
  type ItemSlot,
  type ItemMatch,
  type ResourceModifier,
} from '../../queries/items'
import type { Slug } from '../../../../lib/api'
import { AUGMENT_SYMBOL_BY_SLOT, augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import type { SetDetail } from '../../queries/sets'

import type { Socket } from '../../queries/sockets'
import type { SocketChoiceAddress } from '../../queries/socketChoices'
import type { Note } from '../../queries/notes'
import { effectValue, itemEnhancementRow, type ItemEnhancementRow } from './structuredRows'
import { EMPTY_SOCKET_PICKS, type SocketPicks } from './socketPicks'
import { titleCasedSlotLabel } from './titleCasedSlotLabel'
import type { MatchKind } from './MatchLegend'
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
    definition: Socket
    choiceAddress: SocketChoiceAddress
    displayName: string
    isEmpty: boolean
    description: string | null
    augmentSlug: Slug | null
  }
  bonusCount?: number
  isMatch: boolean
}
export function effectRowMatchKind(row: EffectRow): MatchKind | null {
  if (!row.isMatch) return null
  if (row.socket?.isEmpty) return 'available'
  return row.hasBonusFilter ? 'bonus' : 'set'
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
export function itemSocketRows(
  item: Item,
  picks: SocketPicks = EMPTY_SOCKET_PICKS,
  itemMatch: ItemMatch | null = null,
  hasBonusFilter = false,
): EffectRow[] {
  if (!itemSlots(item).length) return []
  const baseRow: EffectRow = {
    notes: [],
    itemName: item.name,
    modifiers: [],
    setSlug: null,
    hasBonusFilter,
    key: 'sockets',
    name: 'Sockets',
    type: null,
    value: '',
    effect: null,
    enhancement: null,
    headingKind: 'sockets',
    isMatch: false,
  }
  function socketRows(socket: Socket, key: string, options?: ItemSlot): EffectRow[] {
    const pick = picks.get(key)
    const matchedSocket =
      !pick && options
        ? (itemMatch
            ? [...itemMatch.augmentSockets, ...itemMatch.craftingSlots, ...itemMatch.randomEffects]
            : []
          ).find((match) => match.sortOrder === options.sortOrder)
        : undefined
    const choice = pick?.kind === 'option' ? pick.option : pick?.augment
    const matchedChoice = matchedSocket?.first
    const matchedSetNames =
      matchedChoice?.matched.sets
        .filter((set) => set.name !== matchedChoice.name)
        .map((set) => set.name) ?? []
    const matchingSetLabel = matchedSetNames.length ? ` (${matchedSetNames.join(' · ')})` : ''
    const effects = choice?.effects ?? []
    const displayName = titleCasedSlotLabel(socket.label)
    const setNames =
      pick?.kind === 'option'
        ? pick.option.setNames
        : pick?.augment.setBonusName
          ? [pick.augment.setBonusName]
          : []
    const effectRow = effects.length === 1 ? toEffectRow(effects[0], false) : null
    const isSetBonus = effects.length === 0 && setNames.length > 0
    const row: EffectRow = {
      ...baseRow,
      ...effectRow,
      itemName: item.name,
      key,
      socketKey: key,
      headingKind: null,
      isMatch: Boolean(matchedSocket),
      name:
        choice?.name ??
        `Empty ${displayName}${augmentSlotSymbol(socket.kind === 'augment_socket' ? 'standard' : 'crafting', socket.label) ? ' Augment Slot' : ''}`,
      type: effectRow?.type ?? (isSetBonus ? 'Set bonus' : null),
      value: effectRow?.value ?? (isSetBonus ? '—' : ''),
      socket: {
        definition: socket,
        choiceAddress: options?.optionSetSlug
          ? { kind: 'option', itemSlug: item.slug, sortOrder: options.sortOrder }
          : {
              kind: 'augment',
              slotLabel: socket.label,
              family: socket.kind === 'augment_socket' ? 'standard' : 'crafting',
            },
        displayName,
        isEmpty: !choice,
        augmentSlug: pick?.kind === 'augment' ? pick.augment.slug : null,
        description: matchedSocket
          ? `can take ${matchedSocket.first.name}${matchingSetLabel}${matchedSocket.count > 1 ? ` and ${matchedSocket.count - 1} more` : ''}`
          : choice
            ? displayName
            : options?.optionSetSlug
              ? options.options.length
                ? `${options.options.length} ${options.options.length === 1 ? 'choice' : 'choices'}`
                : 'No choices served'
              : null,
      },
    }
    return [
      row,
      ...(effects.length > 1
        ? effects.map((effect, position) => ({
            ...toEffectRow(effect, false),
            key: `${key}/effect-${position}`,
            socketKey: key,
            itemName: item.name,
          }))
        : []),
      ...(choice?.grantedSockets.flatMap((grant, position) =>
        socketRows(grant, `${key}/grant-${position}`),
      ) ?? []),
    ]
  }
  return [
    baseRow,
    ...orderedItemSockets(itemSlots(item)).flatMap((socket) =>
      socketRows(socket, `socket-${socket.sortOrder}`, socket),
    ),
  ]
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
