import { expect, it, vi } from 'vitest'
import { slugFromPathSegment } from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import ruinsResponse from './fixtures/quest-ruins-of-myth-drannor.json'
import { fetchQuest, toQuestDetail } from './quests'

it('reports a missing quest item list with its path and field', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ slug: slugFromPathSegment('test-7')!, name: 'The Storm' })),
  )
  await expect(fetchQuest(slugFromPathSegment('test-7')!)).rejects.toMatchObject({
    kind: 'api-response',
    message: expect.stringContaining('/v1/quests/test-7: items'),
  })
  vi.restoreAllMocks()
})

it('maps quest loot to the resource domain shape', () => {
  const quest = toQuestDetail({
    slug: slugFromPathSegment('the-storm')!,
    name: 'The Storm',
    pack: 'Storm Pack',
    is_raid: true,
    level: 10,
    epic_level: 30,
    patron: 'House Storm',
    items: [
      {
        slug: slugFromPathSegment('test-11')!,
        name: 'Storm Blade',
        slot: 'Main Hand',
        minimum_level: 20,
        loot_type: 'chest',
        is_rare: true,
        chest: 'end chest',
        price: [],
        vendor: null,
      },
    ],
    augments: [],
  })
  expect(quest.isRaid).toBe(true)
  expect(quest.level).toBe(10)
  expect(quest.epicLevel).toBe(30)
  expect(quest.patron).toBe('House Storm')
  expect(quest.items[0]).toEqual({
    slug: slugFromPathSegment('test-11')!,
    name: 'Storm Blade',
    slot: 'Main Hand',
    minimumLevel: 20,
  })
})

const ruins = apiFixture(ruinsResponse)

it('maps every quest augment in served order without chest or rarity', () => {
  expect(toQuestDetail(ruins).augments).toEqual(
    ruins.augments.map(({ slug, name, min_level }) => ({ slug, name, minimumLevel: min_level })),
  )
})

it('rejects a missing quest augment list', () => {
  expect(() => toQuestDetail(Object.assign({ ...ruins }, { augments: undefined }))).toThrow(
    `/v1/quests/${ruins.slug}: augments`,
  )
})
