import { readdirSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { slugFromPathSegment, type Slug } from '../../../lib/api'
import { isRecord } from '../../../lib/isRecord'
import { capturedAnswer, capturedRequest } from '../../../test/capturedAnswer'
import {
  fetchAugment,
  fetchEffectBatch,
  fetchEffectDetail,
  fetchItem,
  fetchItemBatch,
} from './items'
import { fetchSet, fetchSetBatch } from './sets'
import { fetchSocketChoices } from './socketChoices'
import item from './fixtures/item-adversion.json'
import effect from './fixtures/effect-charisma.json'

type Row = Record<string, unknown>
type Rewrite = (row: Row, collection: string) => boolean

function reference(name: unknown, slug: unknown = 'test-reference', id: unknown = 1): Row | null {
  return name === null ? null : { name, slug, id }
}

const rewrites: Record<string, Rewrite> = {
  effectLine(row) {
    if (!('effect_slug' in row && 'verbose_name' in row)) return false
    row.effect = reference(row.name, row.effect_slug, row.effect_id)
    delete row.effect_slug
    delete row.effect_id
    return true
  },
  carrier(row) {
    if (!('line' in row && 'effect' in row)) return false
    row.effect = reference(row.effect, row.effect_slug, row.effect_id)
    delete row.effect_slug
    delete row.effect_id
    return row.effect !== null
  },
  setTier(row) {
    if (!('set_name' in row && 'line' in row)) return false
    row.set = reference(row.set_name, row.set_slug, row.set_id)
    delete row.set_name
    delete row.set_slug
    delete row.set_id
    return true
  },
  stat(row, collection) {
    if (collection !== 'bonuses' || !('stat' in row)) return false
    row.stat = reference(row.stat)
    return true
  },
  target(row, collection) {
    if (collection !== 'bonuses' || !('target' in row)) return false
    row.target = reference(row.target)
    return true
  },
}

const exercised = new Set<string>()
function rewrite(value: unknown, collection = ''): void {
  if (Array.isArray(value)) {
    for (const entry of value) rewrite(entry, collection)
  } else if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) rewrite(child, key)
    for (const [name, apply] of Object.entries(rewrites))
      if (apply(value, collection)) exercised.add(name)
  }
}

function serve(answer: unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(answer)),
  )
}

afterEach(() => vi.unstubAllGlobals())

function parity(title: string, answer: unknown, fetchAnswer: () => Promise<unknown>): void {
  const changed = structuredClone(answer)
  rewrite(changed)
  it(title, async () => {
    serve(answer)
    const original = await fetchAnswer()
    serve(changed)
    expect(await fetchAnswer()).toStrictEqual(original)
    expect(fetch).toHaveBeenCalledOnce()
  })
}

const details: Record<string, (slug: Slug) => Promise<unknown>> = {
  items: fetchItem,
  effects: fetchEffectDetail,
  sets: fetchSet,
  augments: fetchAugment,
}

const directory = 'src/features/resources/queries/fixtures/'
for (const file of readdirSync(directory)) {
  const capture = directory + file
  const { pathname, searchParams } = new URL(
    capturedRequest(capture).path,
    'https://captured-api.invalid',
  )
  const [, , resource, slug, choices] = pathname.split('/')
  const answer: Row = JSON.parse(capturedAnswer(capture).body)
  const key = slug ? slugFromPathSegment(slug) : null
  const detail = details[resource]
  if (detail && key && !choices) {
    parity(file, answer, () => detail(key))
    const batch =
      resource === 'effects' ? fetchEffectBatch : resource === 'sets' ? fetchSetBatch : null
    if (batch)
      parity('batch ' + file, { [resource]: [answer], total: 1, offset: 0, limit: 50 }, () =>
        batch([key]),
      )
  } else if (resource === 'items' && searchParams.get('view') === 'full') {
    parity(file, answer, () =>
      fetchItemBatch(searchParams.getAll('slug').map((value) => slugFromPathSegment(value)!)),
    )
  } else if (resource === 'augments' || choices === 'augments') {
    const rows = answer.augments
    if (!Array.isArray(rows)) throw new Error(file)
    const slotLabel = searchParams.get('slot') ?? rows[0].slots[0]
    parity(file, { ...answer, total: rows.length }, () =>
      fetchSocketChoices({ kind: 'augment', slotLabel, systemSlug: key }, ''),
    )
  } else if (choices === 'options' || resource === 'random-effects') {
    const optionSetSlug = slugFromPathSegment(searchParams.get('option_set')!)!
    const itemSlug = slugFromPathSegment(searchParams.get('item') ?? 'test-item')!
    const slotLabel = searchParams.get('slot') ?? ''
    parity(file, answer, () =>
      fetchSocketChoices(
        { kind: 'option', slotLabel, systemSlug: key, optionSetSlug, itemSlug },
        '',
      ),
    )
  }
}

it('exercises every rewrite', () => {
  expect(exercised).toEqual(new Set(Object.keys(rewrites)))
})

it('uses the effect identity without replacing the line name or requiring a new stat', async () => {
  const slug = slugFromPathSegment(item.slug)!
  const line = item.effects[0]
  serve(item)
  const original = await fetchItem(slug)
  serve({
    ...item,
    effects: [
      { ...line, effect_slug: undefined, effect: reference('Different', line.effect_slug) },
      ...item.effects.slice(1),
    ],
  })
  expect(await fetchItem(slug)).toStrictEqual(original)
})

it('names the served field when a nested effect slug is invalid', async () => {
  const answer = structuredClone(effect)
  Object.assign(answer.items.items[0].lines[0], { effect: reference('Effect', 'bad/slug') })
  serve(answer)
  await expect(fetchEffectDetail(slugFromPathSegment(effect.slug)!)).rejects.toThrow(
    `/v1/effects/${effect.slug}: items.items[0].lines[0].effect.slug`,
  )
})

it('names the invalid stat in a batch', async () => {
  const answer = structuredClone(item)
  Object.assign(answer.effects[0].bonuses[0], { stat: { name: 1 } })
  serve({ items: [answer], total: 1, limit: 50, offset: 0 })
  await expect(fetchItemBatch([slugFromPathSegment(item.slug)!])).rejects.toThrow(
    '/v1/items: items[0].effects[0].bonuses[0].stat.name',
  )
})
