import {
  queryOptions,
  skipToken,
  useQuery,
  hashKey,
  type UseQueryResult,
} from '@tanstack/react-query'
import { shouldRetryQuery, type ApiQueryParameters } from '../../../lib/api'
import { fetchSocketChoices, type SocketChoiceAddress, type SocketChoice } from './socketChoices'
import { NEVER_STALE_QUERY_OPTIONS } from './neverStaleQueryOptions'

export function socketChoicesQueryOptions(
  address: SocketChoiceAddress | null,
  searchQuery = '',
  parameters: ApiQueryParameters = {},
): ReturnType<typeof queryOptions<SocketChoice[]>> {
  return queryOptions<SocketChoice[]>({
    queryKey: ['socket-choices', address, searchQuery.trim(), parameters] as const,
    queryFn: address ? () => fetchSocketChoices(address, searchQuery, parameters) : skipToken,
    retry: shouldRetryQuery,
    ...NEVER_STALE_QUERY_OPTIONS,
  })
}

export function useSocketChoices(
  address: SocketChoiceAddress | null,
  searchQuery = '',
  parameters: ApiQueryParameters = {},
): UseQueryResult<SocketChoice[]> {
  return useQuery({
    ...socketChoicesQueryOptions(address, searchQuery, parameters),
    placeholderData: (previous, query) =>
      hashKey([query?.queryKey[1], query?.queryKey[3]]) === hashKey([address, parameters])
        ? previous
        : undefined,
  })
}
