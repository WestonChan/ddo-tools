import type { ComponentProps } from 'react'
import { BriefCardDescription, CardDescription } from './CardDescription'
import { EffectListFullView, EffectListBriefView } from './EffectList'
import { CostToCraft } from './CostToCraft'
import { ResourceStatusView } from './ResourceStatusView'
import {
  OtherNameView,
  OriginView,
  ItemStatsView,
  BonusStatsView,
  AugmentEffectsView,
  DamageView,
  SetTiersView,
  ItemClickiesView,
  SourceQuestsView,
  AcceptedItemsView,
  RuleAlternativesView,
  LinkedItemsView,
  LinkedAugmentsView,
  SourceRecipesView,
  CountsView,
  ItemSourcesView,
} from './ResourceCardViews'

export const CARD_SECTIONS = {
  description: { FullView: CardDescription, BriefView: BriefCardDescription },
  'matched-alias': { heading: 'Also called', FullView: OtherNameView },
  'verbose-name': { heading: 'Verbose name', FullView: OtherNameView },
  origin: { FullView: OriginView },
  stats: { FullView: ItemStatsView },
  'granted-stats': { heading: 'Stats', FullView: BonusStatsView },
  enchantments: { FullView: EffectListFullView, BriefView: EffectListBriefView },
  'enchantment-lines': { heading: 'Enchantments', FullView: AugmentEffectsView },
  damage: { heading: 'Damage', FullView: DamageView },
  'set-bonuses': { heading: 'Set bonuses', FullView: SetTiersView },
  clickies: { heading: 'Clickies', FullView: ItemClickiesView },
  quests: { heading: 'Quests', FullView: SourceQuestsView, briefEntryLimit: 5 },
  'accepted-items': { heading: 'Accepted items', FullView: AcceptedItemsView },
  'rule-conditions': { heading: 'Any item that is', FullView: RuleAlternativesView },
  items: { heading: 'Items', FullView: LinkedItemsView, briefEntryLimit: 5 },
  augments: { heading: 'Augments', FullView: LinkedAugmentsView, briefEntryLimit: 5 },
  recipes: { heading: 'Recipes', FullView: SourceRecipesView, briefEntryLimit: 5 },
  'found-on': { heading: 'Found on', FullView: CountsView },
  sources: { heading: 'Obtained from', FullView: ItemSourcesView, briefEntryLimit: 3 },
  'source-location': { heading: 'Obtained from', FullView: CardDescription },
  status: { FullView: ResourceStatusView },
  'cost-to-craft': { heading: 'Cost to craft', FullView: CostToCraft },
} as const
export type SectionKey = keyof typeof CARD_SECTIONS
export type CardSections = {
  [Key in SectionKey]?: ComponentProps<(typeof CARD_SECTIONS)[Key]['FullView']>['entries']
}
