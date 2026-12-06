import {
  QueryClient,
  skipToken,
  type DefaultError,
  type DefaultedQueryObserverOptions,
  type QueryKey,
  type QueryObserverOptions,
} from '@tanstack/react-query'
import { galleryQueryResponse, seedGalleryQueries } from './gallerySeed'
import { seedGalleryFilterVocabularies } from './galleryFilters'

export class GalleryQueryClient extends QueryClient {
  constructor() {
    super({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
    seedGalleryQueries(this)
    seedGalleryFilterVocabularies(this)
  }

  override defaultQueryOptions<
    TQueryResult = unknown,
    TError = DefaultError,
    TSelectedResult = TQueryResult,
    TStoredResult = TQueryResult,
    TQueryKey extends QueryKey = QueryKey,
    TPageParam = never,
  >(
    options:
      | QueryObserverOptions<
          TQueryResult,
          TError,
          TSelectedResult,
          TStoredResult,
          TQueryKey,
          TPageParam
        >
      | DefaultedQueryObserverOptions<
          TQueryResult,
          TError,
          TSelectedResult,
          TStoredResult,
          TQueryKey
        >,
  ): DefaultedQueryObserverOptions<
    TQueryResult,
    TError,
    TSelectedResult,
    TStoredResult,
    TQueryKey
  > {
    const defaults = super.defaultQueryOptions(options)
    return {
      ...defaults,
      queryFn:
        defaults.queryFn === skipToken
          ? skipToken
          : () =>
              (this.getQueryData(defaults.queryKey) ??
                galleryQueryResponse(defaults.queryKey)) as TQueryResult,
    }
  }
}
