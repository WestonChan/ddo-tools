import type { AugmentSummary, ItemAugmentSlotOption } from '../../queries/items'

export type SocketPick =
  | { kind: 'option'; position: number; option: ItemAugmentSlotOption; recipePosition: number }
  | { kind: 'augment'; augment: AugmentSummary; recipePosition: number }

export type SocketPicks = ReadonlyMap<string, SocketPick>

export const EMPTY_SOCKET_PICKS: SocketPicks = new Map()

export type SocketPicksInput =
  | { kind: 'readonly'; picks: SocketPicks }
  | {
      kind: 'preview'
      picks: SocketPicks
      choose: (key: string, pick: SocketPick) => void
      clear: (key: string) => void
      clearAll: () => void
    }

export const EMPTY_SOCKET_PICKS_INPUT: SocketPicksInput = {
  kind: 'readonly',
  picks: EMPTY_SOCKET_PICKS,
}

export const SOCKET_PICKS_NOTICES: Record<SocketPicksInput['kind'], string | null> = {
  readonly: null,
  preview: 'Preview only. Equip it on the Gear page to keep these picks.',
}
