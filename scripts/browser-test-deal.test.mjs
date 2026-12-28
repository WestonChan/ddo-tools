import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { parsedBrowserArguments, shardTestList } from './browser-test-deal.mjs'

test('removes either spelling of --shard and preserves the other arguments in order', () => {
  const playwrightArguments = ['landing.spec.ts', '--grep', 'page', '--list']
  for (const option of [['--shard=2/3'], ['--shard', '2/3']]) {
    assert.deepEqual(
      parsedBrowserArguments(['landing.spec.ts', ...option, '--grep', 'page', '--list']),
      {
        playwrightArguments,
        shard: { number: 2, count: 3 },
      },
    )
  }
  assert.deepEqual(parsedBrowserArguments(playwrightArguments), {
    playwrightArguments,
    shard: undefined,
  })
})

test('rejects missing, malformed and out-of-range shard numbers', () => {
  for (const fraction of [
    '',
    '3',
    '0/12',
    '13/12',
    '1/0',
    'a/b',
    '1.5/2',
    '1/2x',
    '1/2/3',
    '1/9007199254740992',
  ]) {
    assert.throws(() => parsedBrowserArguments([`--shard=${fraction}`]), /--shard.*N\/M/)
  }
  assert.throws(() => parsedBrowserArguments(['--shard']), /--shard.*N\/M/)
  assert.throws(() => parsedBrowserArguments(['--shard', '--list']), /--shard.*N\/M/)
})

test('rejects a second shard even across spellings', () => {
  assert.throws(
    () => parsedBrowserArguments(['--shard', '1/2', '--list', '--shard=1/2']),
    /--shard.*once/,
  )
})

const listedSpec = (file, title, ...projects) => ({
  file,
  title,
  tests: projects.map((projectName) => ({ projectName, results: [] })),
})
const gallery = 'gallery.spec.ts'
const focus = 'layout/focus.spec.ts'
const suites = [
  {
    file: gallery,
    specs: [
      listedSpec(gallery, 'wide > narrow', 'chromium'),
      listedSpec(gallery, 'narrow', 'chromium'),
    ],
    suites: [
      {
        title: 'shared page',
        specs: [listedSpec(gallery, 'opens', 'chromium', '')],
        suites: [
          {
            title: 'menu',
            specs: [listedSpec(gallery, 'closes', 'chromium', '')],
          },
        ],
      },
      { title: 'shared page', specs: [listedSpec(gallery, 'reloads', 'chromium')] },
    ],
  },
  {
    file: focus,
    specs: [listedSpec(focus, 'ring', 'chromium', '')],
    suites: [
      { title: 'shared page', specs: [listedSpec(focus, 'opens', 'chromium')] },
      { title: '', specs: [listedSpec(focus, 'tabs', ''), listedSpec(focus, 'returns', '')] },
    ],
  },
]
const cards = [
  ['[chromium] › gallery.spec.ts › wide > narrow'],
  ['[chromium] › gallery.spec.ts › narrow'],
  [
    '[chromium] › gallery.spec.ts › shared page › opens',
    '[chromium] › gallery.spec.ts › shared page › menu › closes',
  ],
  [
    '[] › gallery.spec.ts › shared page › opens',
    '[] › gallery.spec.ts › shared page › menu › closes',
  ],
  ['[chromium] › gallery.spec.ts › shared page › reloads'],
  ['[chromium] › layout/focus.spec.ts › ring'],
  ['[] › layout/focus.spec.ts › ring'],
  ['[chromium] › layout/focus.spec.ts › shared page › opens'],
  ['[] › layout/focus.spec.ts › tabs', '[] › layout/focus.spec.ts › returns'],
]

test('deals neighbouring tests in turn and keeps each project’s top-level describe whole at every shard count', () => {
  for (let count = 1; count <= cards.length + 1; count++) {
    for (let number = 1; number <= count; number++) {
      const expected = []
      for (let index = number - 1; index < cards.length; index += count)
        expected.push(...cards[index])
      const shard = { number, count }
      if (expected.length) assert.deepEqual(shardTestList(suites, shard), expected)
      else assert.throws(() => shardTestList(suites, shard), /no tests/i)
    }
  }
})

test('refuses a shard when the listing is empty', () => {
  assert.throws(() => shardTestList([], { number: 1, count: 1 }), /1\/1.*no tests/i)
})

test('reports Playwright’s own diagnostic when listing fails', () => {
  const listing = spawnSync(
    process.execPath,
    ['scripts/browser-tests.mjs', '--shard=1/2', '--invalid-listing-option'],
    { encoding: 'utf8' },
  )
  assert.equal(listing.status, 1)
  assert.match(listing.stderr, /listing failed.*unknown option.*--invalid-listing-option/is)
})
