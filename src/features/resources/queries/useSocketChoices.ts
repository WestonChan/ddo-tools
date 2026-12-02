import {
  queryOptions,
  skipToken,
  useQuery,
  hashKey,
  type UseQueryResult,
} from '@tanstack/react-query'
import { shouldRetryQuery } from '../../../lib/api'
import { fetchSocketAugments, type SocketChoiceAddress, type SocketChoice } from './socketChoices'
import { NEVER_STALE_QUERY_OPTIONS } from './neverStaleQueryOptions'

export function socketChoicesQueryOptions(
  address: SocketChoiceAddress | null,
  searchQuery = '',
): ReturnType<typeof queryOptions<SocketChoice[]>> {
  return queryOptions<SocketChoice[]>({
    queryKey: ['socket-choices', address, searchQuery.trim()] as const,
    queryFn:
      address?.kind === 'augment' && address.family === 'standard'
        ? () => fetchSocketAugments(address.slotLabel, searchQuery)
        : skipToken,
    retry: shouldRetryQuery,
    ...NEVER_STALE_QUERY_OPTIONS,
  })
}

export function useSocketChoices(
  address: SocketChoiceAddress | null,
  searchQuery = '',
): UseQueryResult<SocketChoice[]> {
  return useQuery({
    ...socketChoicesQueryOptions(address, searchQuery),
    placeholderData: (previous, query) =>
      hashKey([query?.queryKey[1]]) === hashKey([address]) ? previous : undefined,
  })
}
