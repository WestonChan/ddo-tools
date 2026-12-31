import { useDebouncedValue } from '../../../hooks'
import { searchText } from '../../../lib/searchWords'
import {
  keepPreviousData,
  queryOptions,
  skipToken,
  useInfiniteQuery,
  useQuery,
  useQueries,
  useQueryClient,
  hashKey,
  type InfiniteData,
  type UseInfiniteQueryResult,
  type UseQueryResult,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query'
import {
  type Slug,
  type ApiQueryParameters,
  API_HTTP_ERROR,
  isApiError,
  shouldRetryQuery,
} from '../../../lib/api'
import {
  fetchAugment,
  fetchEffectDetail,
  fetchEffectBatch,
  fetchItem,
  fetchItemBatch,
  fetchItemMatch,
  filterOnlyMatch,
  type ItemMatch,
  type AugmentDetail,
  type Item,
} from './items'
import {
  fetchItemPage,
  itemListParameters,
  type ItemListFilters,
  type ItemListSort,
  type ItemPage,
  type ItemListScope,
  type ItemMatchSources,
  ITEM_PAGE_SIZE,
  ITEM_MATCH_PARAMETER_NAMES,
} from './itemList'
import { fetchSet, fetchSetBatch, type SetDetail } from './sets'
import { detailBatchPrefetcher } from './prefetchDetailBatch'
import { DETAIL_BATCH_LIMIT } from './fetchDetailBatch'
import { fetchQuest, type QuestDetail } from './quests'
import {
  fetchAdventurePack,
  fetchQuestChain,
  fetchSaga,
  fetchCraftingSystem,
  fetchVendor,
  fetchEvent,
  type SourceDetail,
} from './sources'

import { NEVER_STALE_QUERY_OPTIONS } from './neverStaleQueryOptions'

type DetailQueryOptions<Result, Key extends QueryKey> = ReturnType<
  typeof queryOptions<Result, Error, Result, Key>
>

const resourceQueryKeys = {
  itemPage: (
    filters: ItemListFilters,
    searchQuery: string,
    matchSources: ItemMatchSources,
    sort: ItemListSort | null,
    scope: ItemListScope,
  ) =>
    [
      'items',
      'page',
      itemListParameters(filters, searchQuery, matchSources, 0, sort, scope),
      scope,
    ] as const,
  item: (slug: Slug | null) => ['items', 'detail', slug] as const,
  effectDetail: (slug: Slug | null) => ['effects', 'detail', slug] as const,
  augment: (slug: Slug | null) => ['augments', 'detail', slug] as const,
  set: (slug: Slug | null) => ['sets', 'detail', slug] as const,
  quest: (slug: Slug | null) => ['quests', 'detail', slug] as const,
  source: (kind: string, slug: Slug) => ['sources', kind, slug] as const,
}

export const itemPageQueryKey = resourceQueryKeys.itemPage

export const itemDetailQueryOptions = (
  slug: Slug | null,
): DetailQueryOptions<Item, ReturnType<typeof resourceQueryKeys.item>> =>
  queryOptions({
    queryKey: resourceQueryKeys.item(slug),
    queryFn: slug === null ? skipToken : () => fetchItem(slug),
    retry: false,
    retryOnMount: false,
    ...NEVER_STALE_QUERY_OPTIONS,
  })

export const setDetailQueryOptions = (
  slug: Slug | null,
): DetailQueryOptions<SetDetail, ReturnType<typeof resourceQueryKeys.set>> =>
  queryOptions({
    queryKey: resourceQueryKeys.set(slug),
    queryFn: slug === null ? skipToken : () => fetchSet(slug),
    retry: false,
    retryOnMount: false,
    ...NEVER_STALE_QUERY_OPTIONS,
  })

export const questDetailQueryOptions = (
  slug: Slug | null,
): DetailQueryOptions<QuestDetail, ReturnType<typeof resourceQueryKeys.quest>> =>
  queryOptions({
    queryKey: resourceQueryKeys.quest(slug),
    queryFn: slug === null ? skipToken : () => fetchQuest(slug),
    retry: false,
    retryOnMount: false,
    ...NEVER_STALE_QUERY_OPTIONS,
  })

export const effectDetailQueryOptions = (
  slug: Slug | null,
): DetailQueryOptions<
  Awaited<ReturnType<typeof fetchEffectDetail>>,
  ReturnType<typeof resourceQueryKeys.effectDetail>
> =>
  queryOptions({
    queryKey: resourceQueryKeys.effectDetail(slug),
    queryFn: slug === null ? skipToken : () => fetchEffectDetail(slug),
    retry: false,
    retryOnMount: false,
    ...NEVER_STALE_QUERY_OPTIONS,
  })

export const augmentDetailQueryOptions = (
  slug: Slug | null,
): DetailQueryOptions<AugmentDetail, ReturnType<typeof resourceQueryKeys.augment>> =>
  queryOptions({
    queryKey: resourceQueryKeys.augment(slug),
    queryFn: slug === null ? skipToken : () => fetchAugment(slug),
    retry: false,
    retryOnMount: false,
    ...NEVER_STALE_QUERY_OPTIONS,
  })

const sourceDetailFetchers = {
  adventurePack: fetchAdventurePack,
  questChain: fetchQuestChain,
  saga: fetchSaga,
  craftingSystem: fetchCraftingSystem,
  vendor: fetchVendor,
  event: fetchEvent,
} satisfies Record<SourceDetail['kind'], (slug: Slug) => Promise<SourceDetail>>

export const sourceDetailQueryOptions = (
  kind: SourceDetail['kind'],
  slug: Slug,
): DetailQueryOptions<SourceDetail, ReturnType<typeof resourceQueryKeys.source>> =>
  queryOptions({
    queryKey: resourceQueryKeys.source(kind, slug),
    queryFn: () => sourceDetailFetchers[kind](slug),
    retry: false,
    retryOnMount: false,
    ...NEVER_STALE_QUERY_OPTIONS,
  })

function itemCardSetQueryOptions(
  slugs: readonly Slug[],
): ReturnType<typeof setDetailQueryOptions>[] {
  return slugs.map(setDetailQueryOptions)
}

export function isDetailQueryReady(
  queryClient: QueryClient,
  detailQuery: { queryKey: QueryKey },
): boolean {
  const status = queryClient.getQueryState(detailQuery.queryKey)?.status
  return status === 'success' || status === 'error'
}

const prefetchItems = detailBatchPrefetcher(fetchItemBatch, itemDetailQueryOptions)
const prefetchSets = detailBatchPrefetcher(fetchSetBatch, setDetailQueryOptions)
const prefetchEffects = detailBatchPrefetcher(fetchEffectBatch, effectDetailQueryOptions)

export async function prefetchItemCard(
  queryClient: QueryClient,
  slug: Slug,
  nearbySlugs: readonly Slug[] = [],
): Promise<void> {
  const items = await prefetchItems(queryClient, slug, nearbySlugs)
  const hoveredItem = await queryClient.ensureQueryData(itemDetailQueryOptions(slug))
  const setSlugs = [
    ...new Set([hoveredItem, ...items].flatMap((item) => item.sets.map((set) => set.slug))),
  ].filter((slug) => queryClient.getQueryData(setDetailQueryOptions(slug).queryKey) === undefined)
  const setBatches: Promise<SetDetail[]>[] = []
  for (let index = 0; index < setSlugs.length; index += DETAIL_BATCH_LIMIT) {
    setBatches.push(
      prefetchSets(queryClient, undefined, setSlugs.slice(index, index + DETAIL_BATCH_LIMIT)),
    )
  }
  await Promise.allSettled([
    ...setBatches,
    ...hoveredItem.sets.map((set) => prefetchSets(queryClient, set.slug)),
  ])
}

export function isItemCardReady(queryClient: QueryClient, slug: Slug): boolean {
  if (!isDetailQueryReady(queryClient, itemDetailQueryOptions(slug))) return false
  const item = queryClient.getQueryData(itemDetailQueryOptions(slug).queryKey)
  return (
    !item ||
    itemCardSetQueryOptions(item.sets.map((set) => set.slug)).every((options) =>
      isDetailQueryReady(queryClient, options),
    )
  )
}

export async function prefetchEffect(
  queryClient: QueryClient,
  slug: Slug,
  nearbySlugs: readonly Slug[] = [],
): Promise<Awaited<ReturnType<typeof fetchEffectDetail>>> {
  await prefetchEffects(queryClient, slug, nearbySlugs)
  return queryClient.ensureQueryData(effectDetailQueryOptions(slug))
}

export function isEffectReady(queryClient: QueryClient, slug: Slug): boolean {
  return isDetailQueryReady(queryClient, effectDetailQueryOptions(slug))
}

export function useItemSearchQuery(searchQuery: string, visit?: string): string {
  const trimmed = searchQuery.trim()
  const debounced = useDebouncedValue(trimmed, 250, visit)
  return trimmed ? debounced : ''
}

export function useItemPage(
  filters: ItemListFilters,
  searchQuery: string,
  matchSources: ItemMatchSources,
  sort: ItemListSort | null = null,
  scope: ItemListScope = { canListWeapons: true },
): UseInfiniteQueryResult<InfiniteData<ItemPage & { searchQuery: string }, number>> {
  return useInfiniteQuery({
    queryKey: resourceQueryKeys.itemPage(filters, searchQuery, matchSources, sort, scope),
    queryFn: async ({ pageParam }) => ({
      ...(await fetchItemPage(filters, searchQuery, matchSources, pageParam, sort, scope)),
      searchQuery,
    }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) => {
      const loadedCount = pages.reduce((count, page) => count + page.items.length, 0)
      return lastPage.items.length > 0 && loadedCount < lastPage.total
        ? pages.length * ITEM_PAGE_SIZE
        : undefined
    },
    placeholderData: keepPreviousData,
    retry: (failureCount, error) =>
      shouldRetryQuery(failureCount, error) &&
      isApiError(error) &&
      (error.kind !== API_HTTP_ERROR || error.httpStatus === 429 || error.httpStatus >= 500),
    ...NEVER_STALE_QUERY_OPTIONS,
  })
}

export function useItem(slug: Slug | null): UseQueryResult<Item> {
  return useQuery({
    ...itemDetailQueryOptions(slug),
    enabled: slug !== null,
  })
}

export function useItemMatch(
  slug: Slug | null,
  parameters: ApiQueryParameters,
): UseQueryResult<ItemMatch | null> {
  const queryClient = useQueryClient()
  const hasFilters = !!(parameters.bonus || parameters.set)
  const hasSearch = typeof parameters.q === 'string' && searchText(parameters.q).words.length > 0
  function fetchOrReuseItemMatch(
    slug: Slug,
    parameters: ApiQueryParameters,
  ): Promise<ItemMatch | null> | ItemMatch | null {
    for (const [key, pages] of queryClient.getQueriesData<InfiniteData<ItemPage>>({
      queryKey: ['items', 'page'],
    })) {
      const pageParameters = key[2] as ApiQueryParameters
      const matchParameters = Object.fromEntries(
        ITEM_MATCH_PARAMETER_NAMES.map((name) => [name, pageParameters[name]]),
      )
      if (hashKey([matchParameters]) !== hashKey([parameters])) continue
      const row = pages?.pages.flatMap((page) => page.items).find((item) => item.slug === slug)
      if (row) return row.matched
    }
    return fetchItemMatch(slug, parameters)
  }
  return useQuery({
    queryKey: ['items', 'match', slug, parameters],
    placeholderData: (previous, query) => {
      if (!previous || !hasFilters || query?.queryKey[2] !== slug) return undefined
      const before = query.queryKey[3] as ApiQueryParameters
      return hashKey([{ ...before, q: undefined }]) === hashKey([{ ...parameters, q: undefined }])
        ? filterOnlyMatch(previous)
        : undefined
    },
    queryFn:
      !slug || (!hasFilters && !hasSearch)
        ? skipToken
        : async () => {
            const match = await fetchOrReuseItemMatch(slug, parameters)
            if (match || !hasSearch || !hasFilters) return match
            const filters = { ...parameters, q: undefined }
            return queryClient.fetchQuery({
              queryKey: ['items', 'match', slug, filters],
              queryFn: () => fetchOrReuseItemMatch(slug, filters),
              ...NEVER_STALE_QUERY_OPTIONS,
              retry: false,
            })
          },
    retry: false,
    ...NEVER_STALE_QUERY_OPTIONS,
  })
}

export function useSets(slugs: readonly Slug[]): UseQueryResult<SetDetail>[] {
  return useQueries({ queries: itemCardSetQueryOptions(slugs) })
}

export function useSet(slug: Slug | null): UseQueryResult<SetDetail> {
  return useQuery({
    ...setDetailQueryOptions(slug),
    enabled: slug !== null,
  })
}

export function useQuest(slug: Slug | null): UseQueryResult<QuestDetail> {
  return useQuery({
    ...questDetailQueryOptions(slug),
    enabled: slug !== null,
  })
}

export function useEffectDetail(
  slug: Slug | null,
  isEnabled = true,
): UseQueryResult<Awaited<ReturnType<typeof fetchEffectDetail>>> {
  return useQuery({
    ...effectDetailQueryOptions(slug),
    enabled: isEnabled && slug !== null,
  })
}

export function useAugment(slug: Slug | null): UseQueryResult<AugmentDetail> {
  return useQuery({
    ...augmentDetailQueryOptions(slug),
    enabled: slug !== null,
  })
}

function useSourceDetail(kind: SourceDetail['kind'], slug: Slug): UseQueryResult<SourceDetail> {
  return useQuery(sourceDetailQueryOptions(kind, slug))
}

export function useAdventurePack(slug: Slug): UseQueryResult<SourceDetail> {
  return useSourceDetail('adventurePack', slug)
}

export function useQuestChain(slug: Slug): UseQueryResult<SourceDetail> {
  return useSourceDetail('questChain', slug)
}

export function useSaga(slug: Slug): UseQueryResult<SourceDetail> {
  return useSourceDetail('saga', slug)
}

export function useCraftingSystem(slug: Slug): UseQueryResult<SourceDetail> {
  return useSourceDetail('craftingSystem', slug)
}

export function useVendor(slug: Slug): UseQueryResult<SourceDetail> {
  return useSourceDetail('vendor', slug)
}

export function useEvent(slug: Slug): UseQueryResult<SourceDetail> {
  return useSourceDetail('event', slug)
}
