import { readdirSync } from 'node:fs'
import { expect, test as base, type Locator, type Page, type Worker } from '@playwright/test'
import capturedArmor from '../../src/features/resources/queries/fixtures/item-beholder-plate-armor.json' with { type: 'json' }
import { answersNaming, pairNaming } from './namedPairs'
import {
  expectUpdateCheckToEnd,
  PublishedSite,
  standInPair,
  UNOPENABLE_API_MODULE,
} from '../standInPair'

const ITEM_ADDRESS = `/resources/items/${capturedArmor.slug}`

const firstPair = pairNaming('Plate from the first copy', { apiCommit: 'first' })
const newerPair = pairNaming('Plate from the newer copy')
const test = base.extend<{ published: PublishedSite; serverRequests: string[] }>({
  published: [
    async ({ context }, provideFixture) => {
      const site = new PublishedSite(firstPair)
      await site.serveTo(context)
      await provideFixture(site)
    },
    { auto: true },
  ],
  serverRequests: [
    async ({ context }, provideFixture) => {
      const serverRequests: string[] = []
      await context.route('**/v1/**', async (route) => {
        serverRequests.push(route.request().url())
        await route.abort()
      })
      await provideFixture(serverRequests)
      expect(serverRequests).toEqual([])
    },
    { auto: true },
  ],
})

async function expectItemNamed(page: Page, itemName: string): Promise<void> {
  await expect(page.getByRole('row', { name: new RegExp(itemName) })).toBeVisible()
}

function openItemNamed(page: Page, itemName: string): Locator {
  return page
    .getByRole('region', { name: 'Item details', exact: true })
    .getByRole('heading', { name: itemName, exact: true })
}

async function reportedAnswerer(page: Page): Promise<string | undefined> {
  const newIssueRequest = page
    .context()
    .waitForEvent('request', (request) => request.url().startsWith('https://github.com/'))
  await page.getByRole('button', { name: 'Report a bug', exact: true }).click()
  const report = new URL((await newIssueRequest).url()).searchParams.get('body')
  return report?.split('\n').find((line) => line.startsWith('**Game data:**'))
}

async function answersFrom(page: Page, itemName: string): Promise<void> {
  await page.goto('/resources/items')
  await expectItemNamed(page, itemName)
}

test('a first visit waits for the copy, a later one downloads nothing', async ({
  page,
  published,
}) => {
  const releaseDatabase = published.holdBack(firstPair.description.database.file)
  await page.goto('/resources/items')
  await expect.poll(() => published.requestCount(firstPair.description.database.file)).toBe(1)
  await expect(page.getByRole('link', { name: 'Resources', exact: true })).toBeVisible()
  await expect(page.getByRole('row', { name: /Plate from/ })).toHaveCount(0)
  releaseDatabase()
  await expectItemNamed(page, 'Plate from the first copy')

  published.forgetRequests()
  await answersFrom(page, 'Plate from the first copy')
  await expectUpdateCheckToEnd(page, published)
  await expect.poll(() => published.requestedFiles).toEqual(['latest.json'])
  expect(await reportedAnswerer(page)).toContain('from the copy in this browser, commit first')
  await page.goto(ITEM_ADDRESS)
  await expect(openItemNamed(page, 'Plate from the first copy')).toBeVisible()
})

test('a page that needs no game data gets the copy ready too', async ({ page, published }) => {
  await page.goto('/')
  await expect
    .poll(() => published.requestedFiles.length)
    .toBe(['latest.json', 'the API', 'the database'].length)
})

test('a newer copy is used from the next visit, and one visit never mixes the two', async ({
  page,
  published,
}) => {
  await answersFrom(page, 'Plate from the first copy')
  published.publish(newerPair)
  const releaseNewer = published.holdBack(newerPair.description.database.file)
  await answersFrom(page, 'Plate from the first copy')
  await expect.poll(() => published.requestCount(newerPair.description.database.file)).toBe(1)
  await page.getByRole('row', { name: /Plate from/ }).click()
  await expect(openItemNamed(page, 'Plate from the first copy')).toBeVisible()
  releaseNewer()
  await expectUpdateCheckToEnd(page, published)
  await answersFrom(page, 'Plate from the newer copy')
})

test('a stored copy keeps answering when the browser is offline', async ({
  page,
  context,
  published,
}) => {
  await answersFrom(page, 'Plate from the first copy')
  published.isReachable = false
  await answersFrom(page, 'Plate from the first copy')
  await context.setOffline(true)
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill('nothing')
  await expect(page.getByRole('row', { name: /Plate from/ })).toHaveCount(0)
})

test('a first visit that reached nothing is answered when the connection returns', async ({
  page,
  context,
  published,
}) => {
  published.isReachable = false
  await page.goto('/resources/items')
  await expect(page.getByText('The game data could not be downloaded.')).toBeVisible()
  await context.setOffline(true)
  published.isReachable = true
  await context.setOffline(false)
  await expectItemNamed(page, 'Plate from the first copy')
})

test('two tabs opened at once both answer from one download', async ({
  page,
  context,
  published,
}) => {
  const secondTab = await context.newPage()
  await Promise.all([page, secondTab].map((tab) => answersFrom(tab, 'Plate from the first copy')))
  expect(published.requestCount(firstPair.description.database.file)).toBe(1)
})

test('both tabs report their own stalled connections and recover on reconnect', async ({
  page,
  context,
  published,
}) => {
  test.setTimeout(110_000)
  const release = published.holdBack('latest.json')
  await page.goto('/resources/items')
  await expect.poll(() => published.requestCount('latest.json')).toBe(1)
  const second = await context.newPage()
  await second.goto('/resources/items')
  await expect
    .poll(() =>
      second.evaluate(async () =>
        (await navigator.locks.query()).pending?.map((lock) => lock.name),
      ),
    )
    .toContain('browser-copy-download')
  for (const tab of [page, second]) {
    await expect(tab.getByRole('button', { name: 'Retry', exact: true })).toBeVisible({
      timeout: 90_000,
    })
    await expect(tab.getByText('The game data could not be downloaded.')).toBeVisible()
  }
  expect(published.requestCount('latest.json')).toBe(4)
  await context.setOffline(true)
  release()
  await context.setOffline(false)
  for (const tab of [page, second]) await expectItemNamed(tab, 'Plate from the first copy')
})

const damagedDatabase = Buffer.alloc(firstPair.description.database.bytes, 'x')

async function changeWorkers(page: Page, script: string, times = 1): Promise<void> {
  await page.route(
    '**/assets/browserCopy.worker-*.js',
    async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, body: `${script}\n${await response.text()}` })
    },
    { times },
  )
}

test('the built site loads copy startup with the page', () => {
  expect(readdirSync('.verification/browser-copy-site/assets')).not.toContainEqual(
    expect.stringMatching(/^startBrowserCopy-.*\.js$/),
  )
})

const interruptedDownloads = [
  {
    name: 'the description is malformed',
    file: 'latest.json',
    body: Buffer.from('{'),
    heading: 'The game data stopped working.',
    reported: 'the description of the published copy could not be read',
  },
  {
    name: 'the download stops',
    file: firstPair.description.database.file,
    body: Buffer.from('x'),
    heading: 'The game data could not be downloaded.',
    reported: 'the download of the copy stopped',
  },
  {
    name: 'the download is damaged',
    file: firstPair.description.database.file,
    body: damagedDatabase,
    heading: 'The game data could not be downloaded.',
    reported: 'the downloaded copy did not match its description',
  },
]

for (const { name, file, body } of interruptedDownloads) {
  test(`recovers when ${name} once`, async ({ page, published }) => {
    published.serveOnceInstead(file, body)
    await page.goto('/resources/items')
    await expect.poll(() => published.requestCount(file), { timeout: 10_000 }).toBe(2)
    await expectItemNamed(page, 'Plate from the first copy')
  })
}

test('recovers when the description is unreachable once', async ({ page, context, published }) => {
  await context.route('**/latest.json', (route) => route.abort(), { times: 1 })
  await page.goto('/resources/items')
  await expect.poll(() => published.requestCount('latest.json'), { timeout: 10_000 }).toBe(1)
  await expectItemNamed(page, 'Plate from the first copy')
})

test('recovers when a file disappears once', async ({ page, published }) => {
  const workers: Worker[] = []
  page.on('worker', (worker) => workers.push(worker))
  published.serveOnceInstead('latest.json', Buffer.from(JSON.stringify(newerPair.description)))
  await answersFrom(page, 'Plate from the first copy')
  expect(published.requestCount('latest.json')).toBe(2)
  expect(workers).toHaveLength(2)
})

for (const [name, script] of [
  [
    'storage refused',
    "CacheStorage.prototype.open = async () => {throw new DOMException('Blocked','SecurityError')};",
  ],
  [
    'no room',
    "Cache.prototype.put = async () => {throw new DOMException('Full','QuotaExceededError')};",
  ],
  ['no cache storage', "Object.defineProperty(self,'caches',{value:undefined});"],
  [
    'refused locks',
    "Object.defineProperty(navigator,'locks',{get(){throw new DOMException('Blocked','SecurityError')}});",
  ],
  [
    'refused channel',
    "self.BroadcastChannel=class {constructor(){throw new DOMException('Blocked','SecurityError')}};",
  ],
]) {
  test(`answers from memory with ${name}`, async ({ page, published }) => {
    await changeWorkers(page, script, 2)
    const release = published.holdBack(firstPair.description.database.file)
    await page.goto('/resources/items')
    await expect(page.getByText(/^Downloading game data: .* MB\.$/)).toBeVisible()
    release()
    await expectItemNamed(page, 'Plate from the first copy')
    expect(await reportedAnswerer(page)).toContain('kept only while this page is open')
    expect(
      await page.evaluate(async () => (await (await caches.open('browser-copy')).keys()).length),
    ).toBe(0)
    expect(published.requestCount('latest.json')).toBe(1)
  })
}

const CASES_WITHOUT_COPY: {
  name: string
  heading: string
  button?: 'Reload' | 'none'
  reported: string
  prepare: (visit: { page: Page; published: PublishedSite }) => Promise<unknown> | void
}[] = [
  {
    heading: 'This browser cannot open the game data.',
    button: 'none',
    name: 'the browser lacks something it needs',
    reported: 'this browser lacks something the copy needs (DecompressionStream)',
    prepare: ({ page }) =>
      page.addInitScript(() => Reflect.deleteProperty(window, 'DecompressionStream')),
  },
  {
    heading: 'The game data could not be downloaded.',
    name: 'GitHub Pages cannot be reached',
    reported: 'the published copy could not be reached',
    prepare: ({ published }) => {
      published.isReachable = false
    },
  },
  {
    heading: 'The site has been updated.',
    button: 'Reload',
    name: 'the published copy is for another release',
    reported: 'the published copy gives answers this version of the site was not written for',
    prepare: ({ published }) =>
      published.publish(pairNaming('Unreadable plate', { answerShapes: 'f'.repeat(64) })),
  },
  ...interruptedDownloads.map(({ name, heading, reported, file, body }) => ({
    name,
    heading,
    reported,
    prepare: ({ page }: { page: Page }) =>
      page
        .context()
        .route(
          '**/' + file,
          (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, body }),
          { times: 2 },
        ),
  })),
  {
    heading: 'The game data stopped working.',
    name: 'the copy does not open',
    reported: 'the copy did not open (Error: The stand-in copy does not open)',
    prepare: ({ published }) =>
      published.publish(pairNaming('Closed plate', { apiModule: UNOPENABLE_API_MODULE })),
  },
  {
    name: 'the worker script does not load',
    heading: 'The site has been updated.',
    button: 'Reload',
    reported: 'the part of the site that opens the copy did not load',
    prepare: ({ page }) =>
      page.route('**/assets/browserCopy.worker-*.js', (route) => route.abort(), { times: 1 }),
  },
  {
    name: 'the format changed',
    heading: 'The site has been updated.',
    button: 'Reload',
    reported: 'the published copy is in a format',
    prepare: ({ published }) =>
      published.serveOnceInstead('latest.json', Buffer.from('{"format":2}')),
  },
  {
    name: 'a file is missing',
    heading: 'The game data could not be downloaded.',
    reported: 'a file of the published copy was missing',
    prepare: ({ published }) => {
      const incomplete = pairNaming('Missing')
      incomplete.contentsByFile.delete(incomplete.description.database.file)
      published.publish(incomplete)
    },
  },
]

for (const { name, reported, heading, button = 'Retry', prepare } of CASES_WITHOUT_COPY) {
  test(`explains when ${name}`, async ({ page, published }) => {
    const visits: string[] = []
    page.on('request', (request) => {
      if (request.isNavigationRequest()) visits.push(request.url())
    })
    await prepare({ page, published })
    await page.goto('/resources/items')
    const notice = page.getByRole('status').filter({ hasText: heading })
    await expect(notice).toBeVisible({ timeout: 10_000 })
    expect(await reportedAnswerer(page)).toContain(`from nowhere, because ${reported}`)
    if (button === 'none') {
      await expect(notice.getByRole('button')).toHaveCount(0)
      return
    }
    published.isReachable = true
    published.publish(firstPair)
    expect(visits).toHaveLength(1)
    await notice.getByRole('button', { name: button, exact: true }).click()
    await expectItemNamed(page, 'Plate from the first copy')
    expect(visits).toHaveLength(button === 'Reload' ? 2 : 1)
  })
}

test('recovers when opening fails once without downloading again', async ({ page, published }) => {
  await changeWorkers(page, "URL.createObjectURL = () => {throw new Error('Cannot open now')};")
  await answersFrom(page, 'Plate from the first copy')
  expect(published.requestCount(firstPair.description.api.file)).toBe(1)
})

test('Retry opens the same files after two opening failures', async ({ page, published }) => {
  await changeWorkers(page, "URL.createObjectURL = () => {throw new Error('Cannot open now')};", 2)
  await page.goto('/resources/items')
  await expect(page.getByText('The game data stopped working.')).toBeVisible()
  expect(await reportedAnswerer(page)).toContain('Cannot open now')
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expectItemNamed(page, 'Plate from the first copy')
  expect(published.requestCount(firstPair.description.api.file)).toBe(2)
})

test('a redirect circle is an unreadable answer and leaves the list', async ({
  page,
  published,
}) => {
  const answers = answersNaming('Plate from the copy')
  const detail = answers.find(({ path }) => path.endsWith(capturedArmor.slug))!
  detail.status = 308
  detail.location = detail.path
  published.publish(standInPair({ apiCommit: 'circle', answers }))
  await page.goto(ITEM_ADDRESS)
  await expect(page.getByText('Something went wrong on our side.')).toBeVisible()
  await expectItemNamed(page, 'Plate from the copy')
})

test('a silent opening lets the visitor try again', async ({ page, published }) => {
  await page.clock.install()
  const release = published.holdBack('latest.json')
  await page.goto('/resources/items')
  await expect.poll(() => published.requestCount('latest.json')).toBe(1)
  await page.clock.fastForward(31_000)
  await expect.poll(() => published.requestCount('latest.json')).toBe(2)
  await expect(page.getByText('The game data stopped working.')).toHaveCount(0)
  await page.clock.fastForward(31_000)
  await expect(page.getByText('The game data stopped working.')).toBeVisible()
  expect(await reportedAnswerer(page)).toContain('the copy took too long to open')
  release()
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expectItemNamed(page, 'Plate from the first copy')
})

for (const loss of ['worker stopped', 'answer too slow']) {
  test(`Retry recovers after two lost copies: ${loss}`, async ({ page }) => {
    await page.clock.install()
    const hasStopped = loss === 'worker stopped'
    await changeWorkers(
      page,
      `self.addEventListener('message', event => {
        event.stopImmediatePropagation()
        self.hasQuestion = true
        ${hasStopped ? "throw new Error('Worker stopped')" : ''}
      });`,
      2,
    )
    const workers: Worker[] = []
    page.on('worker', (worker) => workers.push(worker))
    await page.goto('/resources/items')
    for (const index of [0, 1]) {
      await expect.poll(() => workers.length).toBeGreaterThan(index)
      if (!hasStopped) {
        await expect.poll(() => workers[index].evaluate('self.hasQuestion')).toBe(true)
        await page.clock.runFor(60_000)
      }
    }
    await expect(page.getByText('The game data stopped working.')).toBeVisible()
    expect(await reportedAnswerer(page)).toContain(
      hasStopped
        ? 'the background script that holds the copy stopped'
        : 'the copy took too long to answer',
    )
    await page.getByRole('button', { name: 'Retry', exact: true }).click()
    await expectItemNamed(page, 'Plate from the first copy')
  })
}

test('a 500 costs only the item detail and leaves the list', async ({ page, published }) => {
  const answers = answersNaming('Plate from the copy')
  const detail = answers.find(({ path }) => path.endsWith(capturedArmor.slug))!
  detail.status = 500
  detail.body = '{}'
  published.publish(standInPair({ apiCommit: 'partial', answers }))
  await page.goto(ITEM_ADDRESS)
  await expect(page.getByText('The game-data service had a problem.')).toBeVisible({
    timeout: 15000,
  })
  await expectItemNamed(page, 'Plate from the copy')
})

for (const hasAlreadyRestarted of [false, true]) {
  test(
    hasAlreadyRestarted
      ? 'a second loss keeps the list until Retry'
      : 'the first loss opens a newer stored copy and replaces the list',
    async ({ page, published }) => {
      const listAnswers = answersNaming('Plate from the failing copy').filter(
        ({ path }) => !path.endsWith(capturedArmor.slug),
      )
      published.publish(standInPair({ apiCommit: 'failing', answers: listAnswers }))
      await answersFrom(page, 'Plate from the failing copy')
      published.publish(newerPair)
      published.forgetRequests()
      if (hasAlreadyRestarted) {
        const worker = page.workers().find((worker) => worker.url().includes('browserCopy.worker'))!
        await worker.evaluate(() => {
          setTimeout(() => {
            throw new Error('Worker stopped')
          }, 0)
        })
      } else {
        await answersFrom(page, 'Plate from the failing copy')
      }
      await expectUpdateCheckToEnd(page, published)
      await page.getByRole('row', { name: /Plate from/ }).click()
      if (hasAlreadyRestarted) {
        const details = page.getByRole('region', { name: 'Item details', exact: true })
        await expect(details.getByText('The game data stopped working.')).toBeVisible()
        await expectItemNamed(page, 'Plate from the failing copy')
        expect(await reportedAnswerer(page)).toContain('because the copy failed while answering')
        await details.getByRole('button', { name: 'Retry', exact: true }).click()
      }
      await expect(openItemNamed(page, 'Plate from the newer copy')).toBeVisible()
      await expectItemNamed(page, 'Plate from the newer copy')
      await expect(page.getByText('Plate from the failing copy')).toHaveCount(0)
      await expect(page.getByText('The game data stopped working.')).toHaveCount(0)
    },
  )
}

for (const { width, address, awaited } of [
  { width: 1440, address: '/resources/items', awaited: 'a list' },
  { width: 375, address: '/resources/items', awaited: 'a list' },
  { width: 1440, address: ITEM_ADDRESS, awaited: 'a shared item link' },
  { width: 375, address: ITEM_ADDRESS, awaited: 'a shared item link' },
]) {
  test(`${awaited} shows the first download above the page at ${width}px, and covers nothing`, async ({
    page,
    published,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    const releaseDatabase = published.holdBack(firstPair.description.database.file)
    await page.goto(address)
    const line = page.getByText(
      /^Downloading game data: \d+\.\d of \d+\.\d MB\. Your next visit will be faster\.$/,
    )
    await expect(line).toBeVisible()
    const lineBox = (await line.boundingBox())!
    const siteBox = (await page.locator('.app').boundingBox())!
    expect(lineBox).toMatchObject({ x: 0, y: 0, width })
    expect(siteBox.y).toBeCloseTo(lineBox.height, 1)
    expect(siteBox.y + siteBox.height).toBeCloseTo(800, 1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      'the line must not widen the page',
    ).toBe(width)
    releaseDatabase()
    await expect(line).toHaveCount(0)
    await expect(page.getByText('Plate from the first copy').first()).toBeVisible()
    expect((await page.locator('.app').boundingBox())!.y).toBe(0)
  })
}

test('nothing is said about the download on a page that needs no game data', async ({
  page,
  published,
}) => {
  published.holdBack(firstPair.description.database.file)
  await page.goto('/settings')
  await expect.poll(() => published.requestCount(firstPair.description.database.file)).toBe(1)
  await expect(page.getByRole('group', { name: 'Theme', exact: true })).toBeVisible()
  await expect(page.getByText(/Downloading game data/)).toHaveCount(0)
})
