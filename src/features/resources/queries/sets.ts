import {
  apiDetailPath,
  apiResponseDiagnosticPath,
  type Slug,
  assertApiResponseFields,
  fetchValidatedApiJson,
  effectListResponseError,
  type ApiSetDetail,
  type ApiSetRow,
} from '../../../lib/api'
import { fetchFilterOptionPage } from '../filters/filterOptionRequests'
import type { FilterOptionRequest } from '../filters/filterOptionSources'
import { toEffect, type AugmentSummary, type Effect } from './items'
import { toNotes, type Note } from './notes'
import { detailBatchFetcher } from './fetchDetailBatch'

export interface SetTier {
  equippedCount: number
  effects: Effect[]
}

export interface SetDetail {
  notes: Note[]
  slug: Slug
  name: string
  tiers: SetTier[]
  items: Array<{ slug: Slug; name: string; slot: string; minimumLevel: number | null }>
  augments: Pick<AugmentSummary, 'slug' | 'name' | 'minimumLevel'>[]
}

export const SET_VOCABULARY_REQUEST = {
  path: '/v1/sets',
  parameters: {},
} as const satisfies FilterOptionRequest

export async function fetchSetVocabulary(
  searchQuery = '',
): Promise<{ rows: string[]; total: number }> {
  const rows: string[] = []
  let total: number
  let offset = 0
  do {
    const page = await fetchFilterOptionPage<ApiSetRow, 'sets'>(
      SET_VOCABULARY_REQUEST,
      'sets',
      { q: searchQuery, offset },
      {
        isValidPage: (page) => page.rows.length > 0 || page.total <= offset,
        responseErrorMessage: `Incomplete set vocabulary for ${SET_VOCABULARY_REQUEST.path}`,
      },
    )
    rows.push(
      ...page.rows.map((set, index) => {
        assertApiResponseFields(
          set,
          SET_VOCABULARY_REQUEST.path,
          { name: 'string' },
          `sets[${offset + index}].`,
        )
        return set.name
      }),
    )
    total = page.total
    offset += page.rows.length
  } while (offset < total)
  return { rows, total }
}

export function toSetDetail(
  apiSet: ApiSetDetail,
  path = apiResponseDiagnosticPath('sets', apiSet?.slug),
  prefix = '',
): SetDetail {
  assertApiResponseFields(
    apiSet,
    path,
    {
      slug: 'string',
      name: 'string',
      items: 'array',
      augments: 'array',
      tiers: 'array',
    },
    prefix,
  )
  apiSet.tiers.forEach((tier, index) => {
    assertApiResponseFields(tier, path, { effects: 'array' }, `${prefix}tiers[${index}].`)
  })
  return {
    notes: toNotes(apiSet, path, prefix),
    slug: apiSet.slug,
    name: apiSet.name,
    items: apiSet.items.map((item) => ({
      slug: item.slug,
      name: item.name,
      slot: item.slot,
      minimumLevel: item.minimum_level,
    })),
    augments: apiSet.augments.map((augment) => ({
      slug: augment.slug,
      name: augment.name,
      minimumLevel: augment.min_level,
    })),
    tiers: apiSet.tiers.map((tier, tierIndex) => ({
      equippedCount: tier.equipped_count,
      effects: tier.effects.map((effect, index) =>
        toEffect(effect, index, path, `${prefix}tiers[${tierIndex}].effects[${index}].`),
      ),
    })),
  }
}

function setResponseError(response: unknown, path: string, prefix = ''): string | null {
  const invalid = (field: string): string => `Invalid response for ${path}: ${prefix}${field}`
  if (response === null || typeof response !== 'object' || Array.isArray(response))
    return invalid('body')
  if (!('items' in response && Array.isArray(response.items))) return invalid('items')
  if (!('augments' in response && Array.isArray(response.augments))) return invalid('augments')
  if (!('tiers' in response && Array.isArray(response.tiers))) return invalid('tiers')
  for (const [index, tier] of response.tiers.entries()) {
    const error = effectListResponseError(tier?.effects, path, `${prefix}tiers[${index}].`)
    if (error) return error
  }
  return null
}

function isApiSetDetail(value: unknown): value is ApiSetDetail {
  return setResponseError(value, '/v1/sets') === null
}

export const fetchSetBatch = detailBatchFetcher({
  path: '/v1/sets',
  rowsKey: 'sets',
  rowError: setResponseError,
  toDetail: toSetDetail,
})

export async function fetchSet(slug: Slug): Promise<SetDetail> {
  const path = apiDetailPath('sets', slug)
  const response = await fetchValidatedApiJson<ApiSetDetail>(
    path,
    undefined,
    isApiSetDetail,
    (invalidResponse) => setResponseError(invalidResponse, path)!,
  )
  return toSetDetail(response, path)
}
