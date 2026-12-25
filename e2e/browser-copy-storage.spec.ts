import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import type { MessageFromCopy, QuestionForCopy } from '../src/lib/browserCopy/copyMessages'
import type * as copyWorkerModule from '../src/lib/browserCopy/copyWorker'
import {
  answersFromCaptures,
  PublishedSite,
  standInPair,
  UNOPENABLE_API_MODULE,
  type StandInPair,
} from './standInPair'

const COPY_WORKER_MODULE = '/src/lib/browserCopy/copyWorker.ts'
const COPY_WORKER_ADDRESS = '**/browserCopy.worker.ts*'
const PACKS_CAPTURE = 'src/lib/api/fixtures/adventure-packs.json'
const ITEM_CAPTURE = 'src/lib/api/fixtures/missing-item.json'

const firstPair = standInPair({
  apiCommit: 'first',
  answers: answersFromCaptures([PACKS_CAPTURE]),
})
const newerPair = standInPair({
  apiCommit: 'newer',
  answers: answersFromCaptures([PACKS_CAPTURE, ITEM_CAPTURE]),
})
const pairOfOtherRelease = standInPair({ apiCommit: 'other', answerShapes: 'f'.repeat(64) })
const unopenablePair = standInPair({ apiCommit: 'broken', apiModule: UNOPENABLE_API_MODULE })

interface CopyWindow extends Window {
  copyWorker: Worker
  messagesFromCopy: MessageFromCopy[]
}

interface OpenedCopy {
  messages: MessageFromCopy[]
  outcome: MessageFromCopy | undefined
}

test.beforeEach(async ({ context }) => {
  await context.route('**/v1/**', (route) => route.abort('failed'))
})

async function publishedSite(context: BrowserContext, pair: StandInPair): Promise<PublishedSite> {
  const site = new PublishedSite(pair)
  await site.serveTo(context)
  return site
}

async function changeWorkerScope(context: BrowserContext, script: string): Promise<void> {
  await context.route(COPY_WORKER_ADDRESS, async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: `${await response.text()}\n${script}` })
  })
}

async function startCopy(page: Page): Promise<void> {
  if (!page.url().endsWith('/')) await page.goto('/')
  await page.evaluate(async (modulePath) => {
    const copyWindow = window as unknown as CopyWindow
    const { startCopyWorker } = (await import(modulePath)) as typeof copyWorkerModule
    copyWindow.messagesFromCopy = []
    copyWindow.copyWorker = startCopyWorker()
    copyWindow.copyWorker.addEventListener('message', ({ data }) => {
      copyWindow.messagesFromCopy.push(data as MessageFromCopy)
    })
  }, COPY_WORKER_MODULE)
}

async function openedCopy(page: Page): Promise<OpenedCopy> {
  const isOutcome = ({ kind }: MessageFromCopy): boolean =>
    kind === 'opened' || kind === 'not-opened'
  let messages: MessageFromCopy[] = []
  await expect
    .poll(async () => {
      messages = await page.evaluate(() => (window as unknown as CopyWindow).messagesFromCopy)
      return messages.some(isOutcome)
    })
    .toBe(true)
  return { messages, outcome: messages.find(isOutcome) }
}

async function openCopy(page: Page): Promise<OpenedCopy> {
  await startCopy(page)
  return openedCopy(page)
}

async function reopenCopy(page: Page): Promise<OpenedCopy> {
  await page.evaluate(() => (window as unknown as CopyWindow).copyWorker.terminate())
  await page.reload()
  return openCopy(page)
}

function opened(pair: StandInPair): MessageFromCopy {
  return {
    kind: 'opened',
    version: {
      apiCommit: pair.description.api_commit,
      builtAt: pair.description.dataset.built_at,
    },
  }
}

async function commitAnsweredBy(page: Page): Promise<unknown> {
  return page.evaluate(async () => {
    const { copyWorker } = window as unknown as CopyWindow
    const answered = new Promise<Uint8Array>((resolve) => {
      copyWorker.addEventListener('message', ({ data }: MessageEvent<MessageFromCopy>) => {
        if (data.kind === 'answered') resolve(data.body)
      })
    })
    const question: QuestionForCopy = { questionNumber: 1, pathAndQuery: '/v1/version' }
    copyWorker.postMessage(question)
    const { api_commit } = JSON.parse(new TextDecoder().decode(await answered))
    return api_commit
  })
}

async function expectUpdateCheckToEnd(page: Page, site: PublishedSite): Promise<void> {
  await expect.poll(() => site.requestCount('latest.json')).toBeGreaterThan(0)
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { held = [], pending = [] } = await navigator.locks.query()
        return [...held, ...pending].map(({ name }) => name)
      }),
    )
    .toEqual([])
}

async function storedFiles(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const files: string[] = []
    for (const cacheName of await caches.keys()) {
      const cache = await caches.open(cacheName)
      for (const { url } of await cache.keys()) files.push(url.slice(url.lastIndexOf('/') + 1))
    }
    return files.filter((file) => file.endsWith('.bin')).sort()
  })
}

function filesOf(...pairs: StandInPair[]): string[] {
  return [...new Set(pairs.flatMap(({ contentsByFile }) => [...contentsByFile.keys()]))].sort()
}

async function changeStoredFile(page: Page, file: string, contents: string | null): Promise<void> {
  await page.evaluate(
    async ([fileName, newContents]) => {
      for (const cacheName of await caches.keys()) {
        const cache = await caches.open(cacheName)
        for (const request of await cache.keys()) {
          if (!request.url.endsWith(`/${fileName}`)) continue
          if (newContents === null) await cache.delete(request)
          else await cache.put(request, new Response(newContents))
        }
      }
    },
    [file, contents] as const,
  )
}

test('a first visit downloads the pair with its progress, stores it and answers', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  const { messages, outcome } = await openCopy(page)
  expect(outcome).toEqual(opened(firstPair))
  const { api, database } = firstPair.description
  const totalBytes = api.bytes + database.bytes
  const progress = messages.filter(({ kind }) => kind === 'downloading')
  expect(progress[0]).toEqual({ kind: 'downloading', receivedBytes: 0, totalBytes })
  expect(progress.at(-1)).toEqual({ kind: 'downloading', receivedBytes: totalBytes, totalBytes })
  expect(await commitAnsweredBy(page)).toBe('first')
  expect(await storedFiles(page)).toEqual(filesOf(firstPair))
  expect(site.requestedFiles.sort()).toEqual([...filesOf(firstPair), 'latest.json'].sort())
})

test('a later visit asks for the description once and downloads nothing', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.forgetRequests()
  const { messages } = await reopenCopy(page)
  expect(messages).toEqual([{ kind: 'opening' }, opened(firstPair)])
  await expectUpdateCheckToEnd(page, site)
  expect(site.requestedFiles).toEqual(['latest.json'])
})

test('a newer pair waits for the next visit, and only its changed file is downloaded', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  expect(newerPair.description.api).toEqual(firstPair.description.api)
  site.publish(newerPair)
  site.forgetRequests()

  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  await expectUpdateCheckToEnd(page, site)
  expect(site.requestedFiles).toEqual(['latest.json', newerPair.description.database.file])
  expect(await commitAnsweredBy(page)).toBe('first')
  expect(await storedFiles(page)).toEqual(filesOf(firstPair, newerPair))

  site.forgetRequests()
  expect((await reopenCopy(page)).outcome).toEqual(opened(newerPair))
  expect(await commitAnsweredBy(page)).toBe('newer')
  await expectUpdateCheckToEnd(page, site)
  expect(site.requestedFiles).toEqual(['latest.json'])
  expect(await storedFiles(page)).toEqual(filesOf(newerPair))
})

test('the page hears nothing of a newer pair that loads behind the one in use', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.publish(newerPair)
  site.forgetRequests()
  await reopenCopy(page)
  await expectUpdateCheckToEnd(page, site)
  expect(await storedFiles(page)).toEqual(filesOf(firstPair, newerPair))
  expect((await openedCopy(page)).messages).toEqual([{ kind: 'opening' }, opened(firstPair)])
})

test('a deploy that changes neither file is taken over without a download', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  const redeployedPair = standInPair({
    apiCommit: 'redeployed',
    answers: answersFromCaptures([PACKS_CAPTURE]),
  })
  expect(filesOf(redeployedPair)).toEqual(filesOf(firstPair))
  site.publish(redeployedPair)
  site.forgetRequests()
  await reopenCopy(page)
  await expectUpdateCheckToEnd(page, site)
  expect(site.requestedFiles).toEqual(['latest.json'])
  expect((await reopenCopy(page)).outcome).toEqual(opened(redeployedPair))
})

test('a pair for another release of the site is not downloaded, and the stored one answers', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.publish(pairOfOtherRelease)
  site.forgetRequests()
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  await expectUpdateCheckToEnd(page, site)
  expect(site.requestedFiles).toEqual(['latest.json'])
  expect(await commitAnsweredBy(page)).toBe('first')
})

test('with nothing stored, a pair for another release of the site is refused', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, pairOfOtherRelease)
  expect((await openCopy(page)).outcome).toMatchObject({
    kind: 'not-opened',
    problem: 'other-answer-shapes',
  })
  expect(site.requestedFiles).toEqual(['latest.json'])
})

test('a release that cannot read the stored pair leaves it for the one that can', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  const recordsOfOtherRelease = await page.evaluate(async (otherShapes) => {
    const [cacheName] = await caches.keys()
    const cache = await caches.open(cacheName)
    const recordRequest = (await cache.keys()).find(({ url }) => url.endsWith('.json'))!
    const records = await (await cache.match(recordRequest))!.text()
    const changed = records.replace(
      /"answer_shapes":"[0-9a-f]+"/g,
      `"answer_shapes":"${otherShapes}"`,
    )
    await cache.put(recordRequest, new Response(changed))
    return changed
  }, pairOfOtherRelease.description.answer_shapes)
  expect(recordsOfOtherRelease).toContain(pairOfOtherRelease.description.answer_shapes)
  site.publish(pairOfOtherRelease)

  expect((await reopenCopy(page)).outcome).toMatchObject({
    kind: 'not-opened',
    problem: 'other-answer-shapes',
  })
  expect(await storedFiles(page)).toEqual(filesOf(firstPair))
})

test('without a connection the stored pair opens, and nothing opens when none is stored', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  site.isReachable = false
  expect((await openCopy(page)).outcome).toMatchObject({
    kind: 'not-opened',
    problem: 'copy-unreachable',
  })
  site.isReachable = true
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  site.isReachable = false
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  expect(await commitAnsweredBy(page)).toBe('first')
})

const { file: databaseFile, bytes: databaseBytes } = firstPair.description.database

for (const { name, contents, problem } of [
  {
    name: 'cut-off',
    contents: firstPair.contentsByFile.get(databaseFile)!.subarray(0, databaseBytes - 1),
    problem: 'download-stopped',
  },
  { name: 'changed', contents: Buffer.alloc(databaseBytes, 'x'), problem: 'download-damaged' },
  { name: 'too long', contents: Buffer.alloc(databaseBytes + 1), problem: 'download-damaged' },
]) {
  test(`a ${name} download is not stored, and the next visit downloads again`, async ({
    page,
    context,
  }) => {
    const site = await publishedSite(context, firstPair)
    site.serveOnceInstead(databaseFile, contents)
    expect((await openCopy(page)).outcome).toMatchObject({ kind: 'not-opened', problem })
    expect(await storedFiles(page)).toEqual([])
    expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  })
}

test('a file that is gone makes the description be read again, once', async ({ page, context }) => {
  const site = await publishedSite(context, newerPair)
  const earlierDescription = Buffer.from(JSON.stringify(firstPair.description))
  site.serveOnceInstead('latest.json', earlierDescription)
  expect((await openCopy(page)).outcome).toEqual(opened(newerPair))
  expect(site.requestCount('latest.json')).toBe(2)
})

test('a file that stays gone is reported after the second description', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, {
    description: firstPair.description,
    contentsByFile: new Map(),
  })
  expect((await openCopy(page)).outcome).toMatchObject({
    kind: 'not-opened',
    problem: 'file-missing',
  })
  expect(site.requestCount('latest.json')).toBe(2)
})

for (const [damage, contents] of [
  ['damaged', 'other bytes'],
  ['cleared', null],
] as const) {
  test(`a ${damage} stored file is downloaded again on that visit`, async ({ page, context }) => {
    const site = await publishedSite(context, firstPair)
    await openCopy(page)
    await changeStoredFile(page, databaseFile, contents)
    expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
    expect(site.requestCount(databaseFile)).toBe(2)
    expect(await commitAnsweredBy(page)).toBe('first')
  })
}

test('storage the browser emptied is a first visit again', async ({ page, context }) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.forgetRequests()
  await page.evaluate(async () => {
    for (const cacheName of await caches.keys()) await caches.delete(cacheName)
  })
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  expect(site.requestedFiles.sort()).toEqual([...filesOf(firstPair), 'latest.json'].sort())
})

test('a newer pair that will not open leaves the working one, and is not tried again', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.publish(unopenablePair)
  await reopenCopy(page)
  await expectUpdateCheckToEnd(page, site)
  expect(await storedFiles(page)).toEqual(filesOf(firstPair, unopenablePair))

  const expectWorkingPairAlone = async (): Promise<void> => {
    site.forgetRequests()
    expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
    await expectUpdateCheckToEnd(page, site)
    expect(site.requestedFiles).toEqual(['latest.json'])
    expect(await storedFiles(page)).toEqual(filesOf(firstPair))
  }
  await expectWorkingPairAlone()
  await expectWorkingPairAlone()
})

test('a first pair that will not open says why, and is not downloaded again', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, unopenablePair)
  const wouldNotOpen = {
    kind: 'not-opened',
    problem: 'would-not-open',
    detail: expect.stringContaining('The stand-in copy does not open'),
  }
  expect((await openCopy(page)).outcome).toEqual(wouldNotOpen)
  expect(await storedFiles(page)).toEqual([])
  site.forgetRequests()
  expect((await reopenCopy(page)).outcome).toEqual(wouldNotOpen)
  expect(site.requestedFiles).toEqual(['latest.json'])
})

test('two tabs opened at once download one copy, and both show it arriving', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  const releaseDatabase = site.holdBack(databaseFile)
  const secondTab = await context.newPage()
  await startCopy(page)
  await expect.poll(() => site.requestCount(databaseFile)).toBe(1)
  await startCopy(secondTab)
  await expect
    .poll(() =>
      secondTab.evaluate(async () => {
        const { pending = [] } = await navigator.locks.query()
        return pending.length
      }),
    )
    .toBe(1)
  releaseDatabase()
  expect((await openedCopy(page)).outcome).toEqual(opened(firstPair))
  const secondCopy = await openedCopy(secondTab)
  expect(secondCopy.outcome).toEqual(opened(firstPair))
  expect(secondCopy.messages.map(({ kind }) => kind)).toContain('downloading')
  expect(site.requestCount(databaseFile)).toBe(1)
  expect(site.requestCount(firstPair.description.api.file)).toBe(1)
  expect(await commitAnsweredBy(page)).toBe('first')
  expect(await commitAnsweredBy(secondTab)).toBe('first')
})

test('a tab opened while another downloads a newer copy answers from the stored one', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.publish(newerPair)
  site.holdBack(newerPair.description.database.file)
  await reopenCopy(page)
  await expect.poll(() => site.requestCount(newerPair.description.database.file)).toBe(1)
  const secondTab = await context.newPage()
  expect((await openCopy(secondTab)).outcome).toEqual(opened(firstPair))
  expect(await commitAnsweredBy(secondTab)).toBe('first')
})

test('a browser of the build’s oldest targets stores and opens the copy', async ({
  page,
  context,
}) => {
  await publishedSite(context, firstPair)
  await changeWorkerScope(context, 'Reflect.deleteProperty(Response, "json")')
  expect((await openCopy(page)).outcome).toEqual(opened(firstPair))
})

test('a stored file whose contents cannot be read is downloaded again on that visit', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.forgetRequests()
  await changeWorkerScope(
    context,
    `const readBody = Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer = function () {
      Response.prototype.arrayBuffer = readBody
      return Promise.reject(new DOMException('The file could not be read', 'NotReadableError'))
    }`,
  )
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  expect(site.requestCount(firstPair.description.api.file)).toBe(1)
  expect(await commitAnsweredBy(page)).toBe('first')
})

test('storage that refuses the site is reported as that, before any download', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await changeWorkerScope(
    context,
    `CacheStorage.prototype.open = () =>
      Promise.reject(new DOMException('The operation is insecure.', 'SecurityError'))`,
  )
  expect((await openCopy(page)).outcome).toEqual({
    kind: 'not-opened',
    problem: 'storage-refused',
    detail: 'SecurityError: The operation is insecure.',
  })
  expect(site.requestedFiles).toEqual([])
})

const FAIL_FIRST_OPENING = `const UnpackingStream = DecompressionStream
  self.DecompressionStream = class {
    constructor() {
      self.DecompressionStream = UnpackingStream
      throw new RangeError('Array buffer allocation failed')
    }
  }`

const failedForLackOfMemory = {
  kind: 'not-opened',
  problem: 'would-not-open',
  detail: 'RangeError: Array buffer allocation failed',
}

test('a pair that opened here before survives a failed opening, and opens on the next visit', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.forgetRequests()
  await changeWorkerScope(context, FAIL_FIRST_OPENING)
  expect((await reopenCopy(page)).outcome).toEqual(failedForLackOfMemory)
  expect(await storedFiles(page)).toEqual(filesOf(firstPair))
  site.isReachable = false
  expect((await reopenCopy(page)).outcome).toEqual(failedForLackOfMemory)
  site.isReachable = true

  await context.unroute(COPY_WORKER_ADDRESS)
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  await expectUpdateCheckToEnd(page, site)
  expect(new Set(site.requestedFiles)).toEqual(new Set(['latest.json']))
})

test('a new deploy of files that opened before does not make a failed opening final', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  const redeployedPair = standInPair({
    apiCommit: 'redeployed',
    answers: answersFromCaptures([PACKS_CAPTURE]),
  })
  site.publish(redeployedPair)
  await reopenCopy(page)
  await expectUpdateCheckToEnd(page, site)
  site.forgetRequests()
  await changeWorkerScope(context, FAIL_FIRST_OPENING)
  expect((await reopenCopy(page)).outcome).toEqual(failedForLackOfMemory)
  await context.unroute(COPY_WORKER_ADDRESS)
  expect((await reopenCopy(page)).outcome).toEqual(opened(redeployedPair))
  await expectUpdateCheckToEnd(page, site)
  expect(new Set(site.requestedFiles)).toEqual(new Set(['latest.json']))
})

test('a newer pair replaces one that opened before and now fails', async ({ page, context }) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.publish(newerPair)
  await changeWorkerScope(context, FAIL_FIRST_OPENING)
  expect((await reopenCopy(page)).outcome).toEqual(opened(newerPair))
  expect(await storedFiles(page)).toEqual(filesOf(newerPair))
})
