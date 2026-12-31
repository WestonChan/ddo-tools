import type { ApiQueryParameters, Slug } from '../../../../lib/api'
import type { Effect, ItemMatch, ResourceModifier } from '../../queries/items'
import type { SourceDetailKind } from '../../queries/sources'
import type { ItemEnhancementRow } from './structuredRows'
import type { OpenItem } from './useOpenItemFromCard'

type BySlug = { slug: Slug }
export type ItemDefinitionOwner = BySlug & { kind: 'vendor' | 'craftingSystem' }
type Definition = BySlug & { name: string; owner: ItemDefinitionOwner }

type CardIdentities = Record<SourceDetailKind, BySlug & { name: string }> & {
  item: BySlug
  itemList: Definition
  itemRule: Definition
  augment: BySlug
  enchantment:
    | { effect: Effect; slug?: never; enhancement?: never }
    | { slug: Slug; effect?: never; enhancement?: never }
    | { enhancement: ItemEnhancementRow; slug?: never; effect?: never }
  set: BySlug
  quest: BySlug
  socket: BySlug
  hint: { name: string; wikiUrl?: string | null }
}
export type CardKind = keyof CardIdentities
type ItemLinks = { onOpenItem?: OpenItem }
type CardExtras = Record<
  SourceDetailKind | 'itemList' | 'itemRule' | 'set' | 'quest',
  ItemLinks
> & {
  item: ItemLinks & { itemMatch?: ItemMatch | null; matchParameters?: ApiQueryParameters }
  enchantment: {
    originName?: string
    modifiers?: ResourceModifier[]
    matchedAlias?: string | null
    bonusType?: { name: string; itemCount: number }
  }
}

export type CardIdentity<Kind extends CardKind> = { kind: Kind } & CardIdentities[Kind]
export type CardReference<Kind extends CardKind = CardKind> = {
  [Key in Kind]: CardIdentity<Key> & (Key extends keyof CardExtras ? CardExtras[Key] : unknown)
}[Kind]

export const CARDLESS_REASONS = {
  emptySlot: 'The empty slot has no pick to show.',
  openedFrom: 'The card only knows the name it was opened from.',
  fixedOption: 'A fixed option has no separate detail.',
  noServedDetail: 'The API serves no detail for this cost or ingredient.',
  noServedOwner: 'The list or rule has no served owner to look it up on.',
  membersListedHere: 'The group members are listed directly below the name.',
  currentCard: 'This card is already about the named effect.',
  noStatReference: 'The answer gives the stat name without a reference.',
}
export type NameCard = CardReference | { cardless: keyof typeof CARDLESS_REASONS }
