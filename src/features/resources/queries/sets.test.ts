import { afterEach, expect, expectTypeOf, it, vi } from 'vitest'
import { apiFixture } from '../../../test/apiFixture'
import { apiErrorDescription, type ApiSetDetail, type ApiSetRow } from '../../../lib/api'
import dreadStalker from './fixtures/set-dread-stalker.json'
import capturedSetResponse from './fixtures/set-devoted-heart.json'
import capturedSetPageResponse from './fixtures/sets-page.json'
import { fetchSet, fetchSetVocabulary, toSetDetail } from './sets'

const capturedSet = apiFixture(capturedSetResponse)
const capturedSetPage = apiFixture(capturedSetPageResponse)

afterEach(() => vi.unstubAllGlobals())

it('accepts the captured set vocabulary shape', () => {
  const sets: ApiSetRow[] = capturedSetPage.sets
  expectTypeOf(sets).toEqualTypeOf<ApiSetRow[]>()
})

it('fetches all pages of matching set names in API order', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ...capturedSetPage, total: 2, limit: 1, sets: [capturedSetPage.sets[0]] }),
      ),
    )
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ...capturedSetPage,
          limit: 1,
          offset: 1,
          total: 2,
          sets: [capturedSetPage.sets[1]],
        }),
      ),
    )
  vi.stubGlobal('fetch', fetchMock)
  expect(await fetchSetVocabulary('  Adherent  ')).toEqual({
    rows: capturedSetPage.sets.slice(0, 2).map((set) => set.name),
    total: 2,
  })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  const urls = fetchMock.mock.calls.map(([url]) => new URL(url as string))
  expect(urls.map((url) => url.searchParams.get('q'))).toEqual(['Adherent', 'Adherent'])
  expect(urls.map((url) => url.searchParams.get('offset'))).toEqual(['0', '1'])
})

it('rejects a set vocabulary page that ends before its declared total', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify({ ...capturedSetPage, sets: [] }))),
      ),
  )
  await expect(fetchSetVocabulary()).rejects.toMatchObject({ kind: 'api-response' })
})

it('reloads an incomplete set vocabulary page before treating it as a contract error', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...capturedSetPage, sets: [] })))
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ ...capturedSetPage, total: capturedSetPage.sets.length })),
    )
  vi.stubGlobal('fetch', fetchMock)
  expect(await fetchSetVocabulary()).toEqual({
    rows: capturedSetPage.sets.map((set) => set.name),
    total: capturedSetPage.sets.length,
  })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(fetchMock.mock.calls[1][1]).toHaveProperty('cache', 'reload')
})

it('maps the augment pieces of a mixed set in served order', () => {
  const set = toSetDetail(apiFixture(dreadStalker) as ApiSetDetail)
  expect(set.augments).toEqual(
    dreadStalker.augments.map(({ slug, name, min_level }) => ({
      slug,
      name,
      minimumLevel: min_level,
    })),
  )
})

it.each(['items', 'augments'])(
  'reloads a missing %s piece list and names the rejected field',
  async (field) => {
    const incomplete = { ...capturedSet, [field]: undefined }
    const fetchMock = vi.fn().mockImplementation(async () => Response.json(incomplete))
    vi.stubGlobal('fetch', fetchMock)
    const message = `/v1/sets/${capturedSet.slug}: ${field}`
    expect(() => toSetDetail(incomplete as ApiSetDetail)).toThrow(message)
    await expect(fetchSet(capturedSet.slug)).rejects.toThrow(message)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][1]).toHaveProperty('cache', 'reload')
  },
)

it('keeps captured set tier effects in owner order with their stat bonuses', () => {
  const set = toSetDetail(capturedSet as ApiSetDetail)
  expect(set.name).toBe('Devoted Heart')
  expect(set.tiers[0].equippedCount).toBe(2)
  expect(set.tiers[0].effects[0]).toMatchObject({
    name: 'Positive Spell Power',
    verboseName: '+36 Equipment Bonus to Positive Spell Power',
    bonuses: [{ statName: 'Positive Spell Power', bonusType: 'Equipment', value: 36 }],
  })
})

it('fetches the set detail and rejects a missing effect list', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(capturedSet)))
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ...capturedSet,
          tiers: [{ ...capturedSet.tiers[0], effects: undefined }],
        }),
      ),
    )
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ...capturedSet,
          tiers: [{ ...capturedSet.tiers[0], effects: undefined }],
        }),
      ),
    )
  vi.stubGlobal('fetch', fetchMock)
  expect((await fetchSet(capturedSet.slug)).tiers[0].effects).toHaveLength(1)
  await expect(fetchSet(capturedSet.slug)).rejects.toMatchObject({ kind: 'api-response' })
})

it('reports a malformed set tier with its path and field', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            ...capturedSet,
            tiers: [capturedSet.tiers[0], { ...capturedSet.tiers[0], effects: null }],
          }),
        ),
      ),
    ),
  )
  const error = await fetchSet(capturedSet.slug).catch((caught: unknown) => caught)
  expect(error).toMatchObject({
    kind: 'api-response',
    message: expect.stringContaining(`/v1/sets/${capturedSet.slug}: tiers[1].effects`),
  })
  expect(apiErrorDescription(error).kind).toBe('our-bug')
})

it('names the set tier field when a tier reaches the mapper without effects', () => {
  expect(() =>
    toSetDetail({ ...capturedSet, tiers: [{ ...capturedSet.tiers[0], effects: null }] } as never),
  ).toThrow(`/v1/sets/${capturedSet.slug}: tiers[0].effects`)
})
