import { afterEach, expect, it, vi } from 'vitest'
import { apiFixture } from '../../../test/apiFixture'
import { API_RESPONSE_ERROR, WHOLE_LIST_PAGE_LIMIT, type ApiAugment } from '../../../lib/api'
import { toAugmentSummary } from './items'
import { fetchSocketAugments } from './socketChoices'
import blue from './fixtures/augments-picker-blue.json'
import defense from './fixtures/augments-picker-blue-defense.json'
import purple from './fixtures/augments-picker-purple.json'

afterEach(() => vi.restoreAllMocks())

it.each([
  ['blue', '', blue],
  ['blue', 'Defense', defense],
  ['purple', '', purple],
] as const)('maps the complete %s augment choices with search %s', async (slot, query, capture) => {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(capture)))
  const choices = await fetchSocketAugments(slot, query)
  expect(choices).toEqual(
    capture.augments.map((augment) => ({
      kind: 'augment',
      augment: toAugmentSummary(apiFixture(augment) as ApiAugment),
    })),
  )
  expect(fetch).toHaveBeenCalledOnce()
  const url = new URL(String(fetch.mock.calls[0][0]))
  expect(url.pathname).toBe('/v1/augments')
  expect([...url.searchParams]).toEqual([
    ['slot', slot],
    ['sort', 'min_level'],
    ['sort', 'name'],
    ...(query ? [['q', query]] : []),
    ['limit', String(WHOLE_LIST_PAGE_LIMIT)],
  ])
})

it('logs and rejects a truncated list instead of offering only the first page', async () => {
  const truncated = { ...blue, total: 3, augments: blue.augments.slice(0, 2) }
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(truncated)))
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await expect(fetchSocketAugments('blue', '')).rejects.toMatchObject({ kind: API_RESPONSE_ERROR })
  expect(log).toHaveBeenCalledWith(expect.objectContaining({ kind: API_RESPONSE_ERROR }))
})
