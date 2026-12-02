import {
  ApiError,
  API_RESPONSE_ERROR,
  WHOLE_LIST_PAGE_LIMIT,
  fetchApiPage,
  type Slug,
  type ApiAugment,
} from '../../../lib/api'
import { toAugmentSummary, type AugmentSummary, type ItemAugmentSlotOption } from './items'

export type SocketChoice =
  | { kind: 'augment'; augment: AugmentSummary }
  | { kind: 'option'; position: number; option: ItemAugmentSlotOption }

export type SocketChoiceAddress =
  | { kind: 'augment'; slotLabel: string; family: string }
  | { kind: 'option'; itemSlug: Slug; sortOrder: number }

export async function fetchSocketAugments(
  slotLabel: string,
  searchQuery: string,
): Promise<SocketChoice[]> {
  const page = await fetchApiPage<ApiAugment, 'augments'>('/v1/augments', 'augments', {
    slot: slotLabel,
    sort: ['min_level', 'name'],
    q: searchQuery.trim() || undefined,
    limit: WHOLE_LIST_PAGE_LIMIT,
  })
  if (page.total !== page.rows.length) {
    const error = new ApiError(
      API_RESPONSE_ERROR,
      0,
      `Incomplete socket choices from /v1/augments: received ${page.rows.length} of ${page.total}`,
    )
    console.error(error)
    throw error
  }
  return page.rows.map((augment) => ({ kind: 'augment', augment: toAugmentSummary(augment) }))
}
