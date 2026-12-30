import type { ComponentProps } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { FilterOption, HoverCard } from '../../../components'
import type { Slug } from '../../../lib/api'
import type { DeclaredFilterChipRow } from '../filters/DeclaredFilterChipRow'
import type { DeclaredFilter } from '../filters/filterOptionSources'
import type { ItemListFilters, ItemFilterCardKind } from '../queries/itemList'
import type { CardReference } from './detail/cardReferences'
import { referenceHoverCard } from './detail/referenceCards'

const FILTER_OPTION_REFERENCES: {
  [Kind in ItemFilterCardKind]: (slug: Slug, option: FilterOption) => CardReference<Kind>
} = {
  quest: (slug) => ({ kind: 'quest', slug }),
  craftingSystem: (slug, option) => ({ kind: 'craftingSystem', slug, name: option.label }),
  socket: (slug) => ({ kind: 'socket', slug }),
  enchantment: (slug, option) => ({
    kind: 'enchantment',
    slug,
    matchedAlias: option.matchedAlias,
    bonusType:
      option.nestedLabel !== undefined && option.itemCount !== undefined
        ? { name: option.nestedLabel, itemCount: option.itemCount }
        : undefined,
  }),
}

export function filterOptionCard(
  client: QueryClient,
  kind: ItemFilterCardKind,
  option: FilterOption,
  nearbyOptions: () => readonly FilterOption[],
): HoverCard | null {
  if (!option.detailSlug) return null
  const reference = FILTER_OPTION_REFERENCES[kind](option.detailSlug, option)
  return referenceHoverCard(client, reference, {
    nearbySlugs: () =>
      nearbyOptions().flatMap((option) => (option.detailSlug ? [option.detailSlug] : [])),
  })
}

export function useFilterOptionCards(
  declarations: readonly DeclaredFilter<ItemListFilters, ItemFilterCardKind>[],
): Pick<ComponentProps<typeof DeclaredFilterChipRow<ItemListFilters>>, 'pickerOptionCard'> {
  const client = useQueryClient()
  return {
    pickerOptionCard: (key, option, nearbyOptions) => {
      const declaration = declarations.find((declaration) => declaration.key === key)
      return declaration && 'hoverKind' in declaration && declaration.hoverKind
        ? filterOptionCard(client, declaration.hoverKind, option, nearbyOptions)
        : null
    },
  }
}
