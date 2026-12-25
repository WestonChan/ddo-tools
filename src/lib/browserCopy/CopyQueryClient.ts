import {
  QueryClient,
  type DefaultError,
  type DefaultedQueryObserverOptions,
  type QueryKey,
  type QueryObserverOptions,
} from '@tanstack/react-query'
import { requestAnswersFor } from '../api/answerSource'
import { currentAnswerer } from './copyReport'

export class CopyQueryClient extends QueryClient {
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
    const { queryFn, queryHash } = defaults
    if (options._defaulted || typeof queryFn !== 'function') return defaults
    const isOnScreen = (): boolean => this.getQueryCache().get(queryHash)?.isActive() ?? false
    return {
      ...defaults,
      networkMode: currentAnswerer().kind === 'server' ? 'online' : 'always',
      queryFn: (context) => requestAnswersFor(isOnScreen, () => queryFn(context)),
    }
  }
}
