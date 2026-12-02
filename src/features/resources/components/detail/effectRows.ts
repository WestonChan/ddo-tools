import type { Slug } from '../../../../lib/api'
import { AUGMENT_SYMBOL_BY_SLOT, augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import type { SetDetail } from '../../queries/sets'
import type { Effect, Item, ItemAugmentSlot, ResourceModifier } from '../../queries/items'
import type { Socket } from '../../queries/sockets'
import type { Note } from '../../queries/notes'
import { effectValue, itemEnhancementRow, type ItemEnhancementRow } from './structuredRows'
import { EMPTY_SOCKET_PICKS, type SocketPicks } from './socketPicks'
import { titleCasedSlotLabel } from './titleCasedSlotLabel'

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
    displayName: string
    isEmpty: boolean
    description: string | null
    augmentSlug: Slug | null
  }
  bonusCount?: number
  isMatch: boolean
}

function orderedItemSockets(sockets: readonly ItemAugmentSlot[]): ItemAugmentSlot[] {
  const symbolOrder = Object.values(AUGMENT_SYMBOL_BY_SLOT)
  const order = (socket: Socket): number => {
    const symbol = augmentSlotSymbol(socket.family, socket.label)
    const index = symbol ? symbolOrder.indexOf(symbol) : -1
    return index < 0 ? symbolOrder.length : index
  }
  return [...sockets].sort((left, right) => order(left) - order(right))
}

export function itemSocketRows(item: Item, picks: SocketPicks = EMPTY_SOCKET_PICKS): EffectRow[] {
  if (!item.augmentSlots.length) return []
  const baseRow: EffectRow = {
    notes: [],
    itemName: item.name,
    modifiers: [],
    setSlug: null,
    hasBonusFilter: false,
    key: 'sockets',
    name: 'Sockets',
    type: null,
    value: '',
    effect: null,
    enhancement: null,
    headingKind: 'sockets',
    isMatch: false,
  }
  function socketRows(socket: Socket, key: string, options?: ItemAugmentSlot): EffectRow[] {
    const pick = picks.get(key)
    const choice = pick?.kind === 'option' ? pick.option : pick?.augment
    const effects = choice?.effects ?? []
    const displayName = titleCasedSlotLabel(socket.label)
    const setNames =
      pick?.kind === 'option'
        ? pick.option.setNames
        : pick?.augment.setBonusName
          ? [pick.augment.setBonusName]
          : []
    const effectRow = effects.length === 1 ? toEffectRow(effects[0], new Set()) : null
    const isSetBonus = effects.length === 0 && setNames.length > 0
    const row: EffectRow = {
      ...baseRow,
      ...effectRow,
      itemName: item.name,
      key,
      socketKey: key,
      headingKind: null,
      name:
        choice?.name ??
        `Empty ${displayName}${augmentSlotSymbol(socket.family, socket.label) ? ' Augment Slot' : ''}`,
      type: effectRow?.type ?? (isSetBonus ? 'Set bonus' : null),
      value: effectRow?.value ?? (isSetBonus ? '—' : ''),
      socket: {
        definition: socket,
        displayName,
        isEmpty: !choice,
        augmentSlug: pick?.kind === 'augment' ? pick.augment.slug : null,
        description: choice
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
            ...toEffectRow(effect, new Set()),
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
    ...orderedItemSockets(item.augmentSlots).flatMap((socket) =>
      socketRows(socket, `socket-${socket.sortOrder}`, socket),
    ),
  ]
}

function matchesBonusFilter(effect: Effect, selectedBonuses: ReadonlySet<string>): boolean {
  if (selectedBonuses.has(effect.name.toLowerCase())) return true
  return effect.bonuses.some(
    (bonus) =>
      (bonus.group?.name !== undefined && selectedBonuses.has(bonus.group.name.toLowerCase())) ||
      selectedBonuses.has(bonus.statName.toLowerCase()) ||
      selectedBonuses.has(`${bonus.statName}:${bonus.bonusType}`.toLowerCase()),
  )
}

function toEffectRow(effect: Effect, selectedBonuses: ReadonlySet<string>, prefix = ''): EffectRow {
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
    isMatch: matchesBonusFilter(effect, selectedBonuses),
  }
}

function setRows(setDetail: SetDetail, selectedBonuses: ReadonlySet<string>): EffectRow[] {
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
      ...tier.effects.map((effect) =>
        toEffectRow(effect, selectedBonuses, `set-${setDetail.slug}-tier-${tier.equippedCount}-`),
      ),
    )
  }
  return rows
}

export function itemEffectRows({
  item,
  effects,
  matchingBonuses = [],
  itemName = '',
  modifiers = [],
  onOpenItem,
}: {
  item?: Item
  effects: Effect[]
  matchingBonuses?: string[]
  itemName?: string
  modifiers?: ResourceModifier[]
  onOpenItem?: (slug: Slug, name: string) => void
}): EffectRow[] {
  const selectedBonuses = new Set(matchingBonuses.map((name) => name.toLowerCase()))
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
            hasBonusFilter: matchingBonuses.length > 0,
          },
        ]
      : []
  return [
    ...enhancementRows,
    ...effects.map((effect) => ({
      ...toEffectRow(effect, selectedBonuses),
      itemName,
      modifiers,
      setSlug: null,
      onOpenItem,
      hasBonusFilter: matchingBonuses.length > 0,
    })),
  ]
}

export function setEffectRows(
  setDetail: SetDetail,
  matchingBonuses: string[] = [],
  onOpenItem?: (slug: Slug, name: string) => void,
): EffectRow[] {
  const selectedBonuses = new Set(matchingBonuses.map((name) => name.toLowerCase()))
  return setRows(setDetail, selectedBonuses).map((row) => ({
    ...row,
    itemName: setDetail.name,
    modifiers: [],
    setSlug: setDetail.slug,
    onOpenItem,
    hasBonusFilter: matchingBonuses.length > 0,
  }))
}
