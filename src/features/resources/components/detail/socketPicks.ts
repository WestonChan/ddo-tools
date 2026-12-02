import type { AugmentSummary, ItemAugmentSlotOption } from '../../queries/items'

export type SocketPick =
  | { kind: 'option'; position: number; option: ItemAugmentSlotOption; recipePosition: number }
  | { kind: 'augment'; augment: AugmentSummary; recipePosition: number }

export type SocketPicks = ReadonlyMap<string, SocketPick>

export const EMPTY_SOCKET_PICKS: SocketPicks = new Map()
