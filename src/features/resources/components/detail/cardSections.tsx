import type { ComponentProps, ReactElement } from 'react'
import { BriefCardDescription, CardDescription } from './CardDescription'
import { EffectListFullView, EffectListBriefView } from './EffectList'
import { CostToCraft } from './CostToCraft'
import { ResourceStatusView } from './ResourceStatusView'
import {
  OtherNameView,
  OriginView,
  ItemStatsView,
  EnchantmentRowsView,
  DamageView,
  ItemClickiesView,
  ListRowsView,
  RuleAlternativesView,
  SourceRecipesView,
  CountsView,
  ItemSourcesView,
} from './ResourceCardViews'

import type { CardReference } from './cardReferences'
import type { OWN_LAYOUT_SECTIONS } from './ownLayoutSections'

type EntryFields<Value> = Value extends string | number | boolean | bigint | symbol
  ? never
  : Value extends (...values: never[]) => infer Result
    ? Result
    : Value extends readonly (infer Entry)[]
      ? Entry
      : Value extends object
        ? Value[keyof Value]
        : never

type CanHoldMarkup<Value, Previous = never> = ReactElement extends Value
  ? true
  : [Extract<Value, ReactElement>] extends [never]
    ? [Value, Previous] extends [Previous, Value]
      ? false
      : CanHoldMarkup<EntryFields<Value>, Value>
    : true

type DataView<View> = View extends (props: infer Props) => unknown
  ? Props extends { entries: infer Entries }
    ? true extends CanHoldMarkup<Entries>
      ? never
      : View
    : never
  : never

export function sharedViews<Views>(
  views: Views & {
    [Key in keyof Views]: { [Variant in keyof Views[Key]]: DataView<Views[Key][Variant]> }
  },
): Views {
  return views
}
export const SHARED_VIEWS = sharedViews({
  description: { FullView: CardDescription, BriefView: BriefCardDescription },
  text: { FullView: CardDescription },
  names: { FullView: OtherNameView },
  origin: { FullView: OriginView },
  damage: { FullView: DamageView },
  table: { FullView: EffectListFullView, BriefView: EffectListBriefView },
  enchantments: { FullView: EnchantmentRowsView },
  list: { FullView: ListRowsView },
  counts: { FullView: CountsView },
})

type OwnLayout = (typeof OWN_LAYOUT_SECTIONS)[number]
export type SectionTable<Keys extends string> = {
  [Key in Keys | OwnLayout]: { heading?: string; briefEntryLimit?: number } & (Key extends OwnLayout
    ? { FullView: React.ComponentType<{ entries: never }>; view?: never }
    : { view: keyof typeof SHARED_VIEWS; FullView?: never; BriefView?: never })
}
const sections = {
  description: { view: 'description' },
  'matched-alias': { heading: 'Also called', view: 'names' },
  'verbose-name': { heading: 'Verbose name', view: 'names' },
  origin: { view: 'origin' },
  stats: { FullView: ItemStatsView },
  'granted-stats': { heading: 'Stats', view: 'enchantments' },
  enchantments: { view: 'table' },
  'enchantment-lines': { heading: 'Enchantments', view: 'enchantments' },
  damage: { heading: 'Damage', view: 'damage' },
  'set-bonuses': { heading: 'Set bonuses', view: 'enchantments' },
  clickies: { heading: 'Clickies', FullView: ItemClickiesView },
  quests: { heading: 'Quests', view: 'list', briefEntryLimit: 5 },
  'accepted-items': { heading: 'Accepted items', view: 'list' },
  'rule-conditions': { heading: 'Any item that is', FullView: RuleAlternativesView },
  items: { heading: 'Items', view: 'list', briefEntryLimit: 5 },
  augments: { heading: 'Augments', view: 'list', briefEntryLimit: 5 },
  'vendor-offers': { view: 'list', briefEntryLimit: 5 },
  recipes: { heading: 'Recipes', FullView: SourceRecipesView, briefEntryLimit: 5 },
  'found-on': { heading: 'Found on', view: 'counts' },
  sources: { heading: 'Obtained from', FullView: ItemSourcesView, briefEntryLimit: 3 },
  'source-location': { heading: 'Obtained from', view: 'text' },
  status: { FullView: ResourceStatusView },
  'cost-to-craft': { heading: 'Cost to craft', FullView: CostToCraft },
} as const
export type SectionKey = keyof typeof sections
export const CARD_SECTIONS = sections satisfies SectionTable<SectionKey>
type View<Key extends SectionKey> = (typeof sections)[Key] extends {
  view: infer Name extends keyof typeof SHARED_VIEWS
}
  ? (typeof SHARED_VIEWS)[Name]['FullView']
  : (typeof sections)[Key] extends { FullView: infer Component extends React.ElementType }
    ? Component
    : never
export type CardSections = {
  [Key in SectionKey]?: Key extends 'vendor-offers'
    ? readonly { vendor: CardReference<'vendor'>; rows: ComponentProps<View<Key>>['entries'] }[]
    : ComponentProps<View<Key>>['entries']
}
