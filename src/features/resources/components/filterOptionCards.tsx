import type { ComponentProps, ReactNode } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { FilterOption } from '../../../components'
import type { DeclaredFilterChipRow } from '../filters/DeclaredFilterChipRow'
import type { DeclaredFilter } from '../filters/filterOptionSources'
import type { ItemListFilters } from '../queries/itemList'
import {
  effectDetailQueryOptions,
  isDetailQueryReady,
  prefetchEffect,
  questDetailQueryOptions,
} from '../queries/useItems'
import { socketTypesQueryOptions } from '../queries/itemFilterVocabularies'
import { SocketHoverCard } from './detail/SocketHoverCard'
import { BonusHoverCard } from './detail/BonusDetailCard'
import { QuestHoverCard } from './detail/ResourceHoverCards'

interface FilterOptionCard {
  render: (option: FilterOption) => ReactNode
  prefetch: (
    client: QueryClient,
    option: FilterOption,
    nearby: readonly FilterOption[],
  ) => Promise<unknown>
  isReady: (client: QueryClient, option: FilterOption) => boolean
}

export const FILTER_OPTION_CARDS: Readonly<Record<string, FilterOptionCard>> = {
  quest: {
    render: (option) =>
      option.detailSlug ? <QuestHoverCard questSlug={option.detailSlug} /> : null,
    prefetch: (client, option) =>
      option.detailSlug
        ? client.ensureQueryData(questDetailQueryOptions(option.detailSlug))
        : Promise.resolve(),
    isReady: (client, option) =>
      option.detailSlug
        ? isDetailQueryReady(client, questDetailQueryOptions(option.detailSlug))
        : true,
  },
  socket: {
    render: (option) =>
      option.detailSlug ? <SocketHoverCard detailSlug={option.detailSlug} /> : null,
    prefetch: () => Promise.resolve(),
    isReady: (client, option) =>
      Boolean(
        client
          .getQueryData(socketTypesQueryOptions().queryKey)
          ?.some((socket) => socket.slug === option.detailSlug),
      ),
  },
  bonus: {
    render: (option) =>
      option.detailSlug ? (
        <BonusHoverCard
          detailSlug={option.detailSlug}
          matchedAlias={option.matchedAlias}
          bonusType={
            option.nestedLabel !== undefined && option.itemCount !== undefined
              ? { name: option.nestedLabel, itemCount: option.itemCount }
              : undefined
          }
        />
      ) : null,
    prefetch: (client, option, nearby) =>
      option.detailSlug
        ? prefetchEffect(
            client,
            option.detailSlug,
            nearby.flatMap((option) => (option.detailSlug ? [option.detailSlug] : [])),
          )
        : Promise.resolve(),
    isReady: (client, option) =>
      option.detailSlug
        ? isDetailQueryReady(client, effectDetailQueryOptions(option.detailSlug))
        : true,
  },
}

export function useFilterOptionCards(
  declarations: readonly DeclaredFilter<ItemListFilters>[],
): Pick<
  ComponentProps<typeof DeclaredFilterChipRow<ItemListFilters>>,
  'renderPickerHover' | 'prefetchPickerHover' | 'isPickerHoverReady'
> {
  const client = useQueryClient()
  function cardFor(key: keyof ItemListFilters): FilterOptionCard | undefined {
    const declaration = declarations.find((declaration) => declaration.key === key)
    return declaration && 'hoverKind' in declaration && declaration.hoverKind
      ? FILTER_OPTION_CARDS[declaration.hoverKind]
      : undefined
  }
  return {
    renderPickerHover: (key, option) => cardFor(key)?.render(option) ?? null,
    prefetchPickerHover: (key, option, nearby) =>
      cardFor(key)?.prefetch(client, option, nearby) ?? Promise.resolve(),
    isPickerHoverReady: (key, option) => cardFor(key)?.isReady(client, option) ?? true,
  }
}
