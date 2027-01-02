import { expect, test as base, type Locator, type Page } from '@playwright/test'
import capturedArmor from '../../src/features/resources/queries/fixtures/item-beholder-plate-armor.json' with { type: 'json' }
import { answersNaming, pairNaming } from './namedPairs'
import {
  answerTo,
  expectUpdateCheckToEnd,
  PublishedSite,
  standInPair,
  UNOPENABLE_API_MODULE,
} from '../standInPair'

const ITEM_ADDRESS = `/resources/items/${capturedArmor.slug}`

const firstPair = pairNaming('Plate from the first copy', { apiCommit: 'first' })
const newerPair = pairNaming('Plate from the newer copy')
const SERVER_ITEM_NAME = 'Plate from the server'
const serverAnswers = answersNaming(SERVER_ITEM_NAME)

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
        const { pathname, search } = new URL(route.request().url())
        serverRequests.push(pathname + search)
        const { body } = answerTo(pathname + search, serverAnswers)!
        await route.fulfill({ status: 200, contentType: 'application/json', body })
      })
      await provideFixture(serverRequests)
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
  serverRequests,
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
  expect(serverRequests).toEqual([])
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
  serverRequests,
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
  expect(serverRequests).toEqual([])
})

test('a stored copy keeps answering when the browser is offline', async ({
  page,
  context,
  published,
  serverRequests,
}) => {
  await answersFrom(page, 'Plate from the first copy')
  published.isReachable = false
  await answersFrom(page, 'Plate from the first copy')
  await context.setOffline(true)
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill('nothing')
  await expect(page.getByRole('row', { name: /Plate from/ })).toHaveCount(0)
  expect(serverRequests).toEqual([])
})

test('a search without a connection to the server is answered when the connection returns', async ({
  page,
  context,
  published,
  serverRequests,
}) => {
  published.isReachable = false
  await page.clock.install()
  await answersFrom(page, SERVER_ITEM_NAME)
  await context.setOffline(true)
  await page.route('**/v1/**', (route) => route.abort('internetdisconnected'))
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill('nothing')
  for (let retryWait = 0; retryWait < 10; retryWait++) await page.clock.runFor(1_000)
  await expect(page.getByText(/^0 results$/)).toHaveCount(0)
  await page.unroute('**/v1/**')
  serverRequests.length = 0

  await context.setOffline(false)
  await page.clock.resume()
  await expect(page.getByText(/^0 results$/)).toBeVisible()
  expect(serverRequests).toHaveLength(1)
  expect(serverRequests[0]).toContain('q=nothing')
})

test('a first visit that reached nothing is answered when the connection returns', async ({
  page,
  context,
  published,
}) => {
  published.isReachable = false
  await page.route('**/v1/**', (route) => route.abort('internetdisconnected'))
  await page.goto('/resources/items')
  await expect(page.getByText('Could not reach the game-data service.')).toBeVisible({
    timeout: 15_000,
  })
  await context.setOffline(true)
  await page.unroute('**/v1/**')
  await context.setOffline(false)
  await expectItemNamed(page, SERVER_ITEM_NAME)
})

test('two tabs opened at once both answer from one download', async ({
  page,
  context,
  published,
  serverRequests,
}) => {
  const secondTab = await context.newPage()
  await Promise.all([page, secondTab].map((tab) => answersFrom(tab, 'Plate from the first copy')))
  expect(published.requestCount(firstPair.description.database.file)).toBe(1)
  expect(serverRequests).toEqual([])
})

const damagedDatabase = Buffer.alloc(firstPair.description.database.bytes, 'x')

const CASES_WITHOUT_COPY: {
  name: string
  reported: string
  prepare: (visit: { page: Page; published: PublishedSite }) => Promise<void> | void
}[] = [
  {
    name: 'the browser lacks something it needs',
    reported: 'this browser lacks something the copy needs (DecompressionStream)',
    prepare: ({ page }) =>
      page.addInitScript(() => Reflect.deleteProperty(window, 'DecompressionStream')),
  },
  {
    name: 'the browser has too little room',
    reported: 'this browser had too little room to keep the copy',
    prepare: async ({ page }) => {
      await page.goto('/404')
      const devtools = await page.context().newCDPSession(page)
      await devtools.send('Storage.overrideQuotaForOrigin', {
        origin: new URL(page.url()).origin,
        quotaSize: 1,
      })
    },
  },
  {
    name: 'GitHub Pages cannot be reached',
    reported: 'the published copy could not be reached',
    prepare: ({ published }) => {
      published.isReachable = false
    },
  },
  {
    name: 'the published copy is for another release',
    reported: 'the published copy gives answers this version of the site was not written for',
    prepare: ({ published }) =>
      published.publish(pairNaming('Unreadable plate', { answerShapes: 'f'.repeat(64) })),
  },
  {
    name: 'the download is damaged',
    reported: 'the downloaded copy did not match its description',
    prepare: ({ published }) =>
      published.serveOnceInstead(firstPair.description.database.file, damagedDatabase),
  },
  {
    name: 'the copy does not open',
    reported: 'the copy did not open (Error: The stand-in copy does not open)',
    prepare: ({ published }) =>
      published.publish(pairNaming('Closed plate', { apiModule: UNOPENABLE_API_MODULE })),
  },
  {
    name: 'its script does not load',
    reported: 'the part of the site that opens the copy did not load',
    prepare: ({ page }) =>
      page.route('**/assets/startBrowserCopy-*.js', (route) => route.abort('failed')),
  },
]

for (const { name, reported, prepare } of CASES_WITHOUT_COPY) {
  test(`the server answers, and a bug report says why, when ${name}`, async ({
    page,
    published,
  }) => {
    await prepare({ page, published })
    await answersFrom(page, SERVER_ITEM_NAME)
    expect(await reportedAnswerer(page)).toContain(`from the server, because ${reported}`)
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

test('a copy that fails half-way leaves the whole visit to the server', async ({
  page,
  published,
}) => {
  const listAnswers = answersNaming('Plate from the failing copy').filter(
    ({ path }) => !path.endsWith(capturedArmor.slug),
  )
  published.publish(standInPair({ apiCommit: 'failing', answers: listAnswers }))
  await answersFrom(page, 'Plate from the failing copy')
  await page.getByRole('row', { name: /Plate from/ }).click()
  await expect(openItemNamed(page, SERVER_ITEM_NAME)).toBeVisible()
  await expectItemNamed(page, SERVER_ITEM_NAME)
  await expect(page.getByText('Plate from the failing copy')).toHaveCount(0)
  expect(await reportedAnswerer(page)).toContain('because the copy failed while answering')
})

test('with neither the copy nor the server, a page says so and can retry', async ({
  page,
  published,
}) => {
  published.isReachable = false
  let isServerReachable = false
  await page.route('**/v1/**', (route) =>
    isServerReachable ? route.fallback() : route.abort('failed'),
  )
  await page.goto('/resources/items')
  await expect(page.getByText('Could not reach the game-data service.')).toBeVisible({
    timeout: 15_000,
  })
  isServerReachable = true
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expectItemNamed(page, SERVER_ITEM_NAME)
})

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
    const line = page.getByText(/^Downloading game data: \d+\.\d of \d+\.\d MB\. Your next visit/)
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
