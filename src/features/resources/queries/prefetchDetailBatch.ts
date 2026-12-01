import type { FetchQueryOptions, QueryClient, QueryKey } from '@tanstack/react-query'
import type { Slug } from '../../../lib/api'
import { DETAIL_BATCH_LIMIT } from './fetchDetailBatch'

export function detailBatchPrefetcher<Detail extends { slug: Slug }, Key extends QueryKey>(
  fetchBatch: (slugs: readonly Slug[]) => Promise<Detail[]>,
  queryOptions: (slug: Slug) => FetchQueryOptions<Detail, Error, Detail, Key>,
): (
  queryClient: QueryClient,
  requiredSlug: Slug | undefined,
  nearbySlugs?: readonly Slug[],
) => Promise<Detail[]> {
  const batchesByClient = new WeakMap<QueryClient, Map<Slug, Promise<Detail[]>>>()
  return async (queryClient, requiredSlug, nearbySlugs = []) => {
    let batchesBySlug = batchesByClient.get(queryClient)
    if (!batchesBySlug) {
      batchesBySlug = new Map()
      batchesByClient.set(queryClient, batchesBySlug)
    }
    const requiredOptions = requiredSlug === undefined ? undefined : queryOptions(requiredSlug)
    const requiredState = requiredOptions && queryClient.getQueryState(requiredOptions.queryKey)
    const isRequiredDetailCovered =
      requiredSlug !== undefined &&
      (batchesBySlug.has(requiredSlug) ||
        requiredState?.data !== undefined ||
        requiredState?.fetchStatus === 'fetching')
    const uniqueSlugs = [
      ...new Set([
        ...(requiredSlug === undefined ? [] : [requiredSlug]),
        ...(isRequiredDetailCovered ? [] : nearbySlugs),
      ]),
    ]
    const pendingBatches = new Set<Promise<Detail[]>>()
    const uncachedSlugs: Slug[] = []
    for (const slug of uniqueSlugs) {
      const pendingBatch = batchesBySlug.get(slug)
      if (pendingBatch) pendingBatches.add(pendingBatch)
      else if (queryClient.getQueryData(queryOptions(slug).queryKey) === undefined) {
        if (queryClient.getQueryState(queryOptions(slug).queryKey)?.fetchStatus === 'fetching') {
          pendingBatches.add(
            queryClient.ensureQueryData(queryOptions(slug)).then((detail) => [detail]),
          )
        } else if (uncachedSlugs.length < DETAIL_BATCH_LIMIT) uncachedSlugs.push(slug)
      }
    }
    if (uncachedSlugs.length) {
      const pendingBatch = fetchBatch(uncachedSlugs)
        .then((details) => {
          for (const detail of details) {
            queryClient.getQueryCache().build(queryClient, queryOptions(detail.slug))
            queryClient.setQueryData<Detail>(queryOptions(detail.slug).queryKey, detail)
          }
          return details
        })
        .finally(() => {
          for (const slug of uncachedSlugs) batchesBySlug.delete(slug)
        })
      for (const slug of uncachedSlugs) batchesBySlug.set(slug, pendingBatch)
      pendingBatches.add(pendingBatch)
    }
    const requiredBatch = requiredSlug === undefined ? undefined : batchesBySlug.get(requiredSlug)
    const requiredDetail =
      requiredOptions &&
      queryClient.ensureQueryData({
        ...requiredOptions,
        queryFn: async (context) => {
          await requiredBatch?.catch(() => undefined)
          const detail = queryClient.getQueryData<Detail>(requiredOptions.queryKey)
          if (detail !== undefined) return detail
          if (typeof requiredOptions.queryFn !== 'function') {
            throw new Error('A required detail must have a query function')
          }
          return requiredOptions.queryFn(context)
        },
      })
    if (requiredDetail) pendingBatches.add(requiredDetail.then((detail) => [detail]))
    const settledBatches = await Promise.allSettled(pendingBatches)
    if (requiredDetail) await requiredDetail
    else await Promise.all(pendingBatches)
    const fetchedDetails = settledBatches.flatMap((batch) =>
      batch.status === 'fulfilled' ? batch.value : [],
    )
    const cachedDetails = uniqueSlugs.flatMap((slug) => {
      const detail = queryClient.getQueryData<Detail>(queryOptions(slug).queryKey)
      return detail ? [detail] : []
    })
    return [
      ...new Map(
        [...cachedDetails, ...fetchedDetails].map((detail) => [detail.slug, detail]),
      ).values(),
    ]
  }
}
