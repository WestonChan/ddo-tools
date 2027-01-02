import { randomBytes } from 'node:crypto'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import type { MessageFromCopy, QuestionForCopy } from '../src/lib/browserCopy/copyMessages'
import type * as copyWorkerModule from '../src/lib/browserCopy/copyWorker'
import {
  answersFromCaptures,
  expectUpdateCheckToEnd,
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

async function startCopy(
  page: Page,
  attempt: 'first' | 'retry' | 'click' = 'first',
): Promise<void> {
  if (!page.url().endsWith('/')) await page.goto('/')
  await page.evaluate(
    async ({ modulePath, attempt }) => {
      const copyWindow = window as unknown as CopyWindow
      const { startCopyWorker } = (await import(modulePath)) as typeof copyWorkerModule
      const previous = copyWindow.messagesFromCopy?.find((message) => message.kind === 'not-opened')
      copyWindow.messagesFromCopy = []
      copyWindow.copyWorker = startCopyWorker(
        attempt === 'retry' && previous?.failedFiles
          ? { failedFiles: previous.failedFiles }
          : attempt,
      )
      copyWindow.copyWorker.addEventListener('message', ({ data }) => {
        copyWindow.messagesFromCopy.push(data as MessageFromCopy)
      })
    },
    { modulePath: COPY_WORKER_MODULE, attempt },
  )
}

function messagesFromCopy(page: Page): Promise<MessageFromCopy[]> {
  return page.evaluate(() => (window as unknown as CopyWindow).messagesFromCopy)
}

async function openedCopy(page: Page): Promise<OpenedCopy> {
  const isOutcome = ({ kind }: MessageFromCopy): boolean =>
    kind === 'opened' || kind === 'not-opened'
  let messages: MessageFromCopy[] = []
  await expect
    .poll(async () => {
      messages = await messagesFromCopy(page)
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

test('a site with an API address of its own asks that API, and never for the copy', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  const apiRequest = page.waitForRequest('**/v1/items?*')
  await page.goto('/resources/items')
  await apiRequest
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState('networkidle')
  expect(site.requestedFiles).toEqual([])
})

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

test('a first visit downloads the readable earlier pair and a later visit reuses it', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, pairOfOtherRelease)
  site.publish(pairOfOtherRelease, [firstPair])
  expect((await openCopy(page)).outcome).toEqual(opened(firstPair))
  expect(site.requestedFiles.sort()).toEqual([...filesOf(firstPair), 'latest.json'].sort())
  site.forgetRequests()
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  await expectUpdateCheckToEnd(page, site)
  expect(site.requestedFiles).toEqual(['latest.json'])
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

test('a file that stays gone is reported after one description', async ({ page, context }) => {
  const site = await publishedSite(context, {
    description: firstPair.description,
    contentsByFile: new Map(),
  })
  expect((await openCopy(page)).outcome).toMatchObject({
    kind: 'not-opened',
    problem: 'file-missing',
  })
  expect(site.requestCount('latest.json')).toBe(1)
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

  site.forgetRequests()
  expect((await reopenCopy(page)).outcome).toMatchObject({
    kind: 'not-opened',
    problem: 'would-not-open',
  })
  await startCopy(page, 'retry')
  const fallback = await openedCopy(page)
  expect(fallback.outcome).toEqual(opened(firstPair))
  expect(fallback.messages).toContainEqual(
    expect.objectContaining({
      kind: 'copy-failure',
      problem: 'would-not-open',
      outcome: 'older-data',
    }),
  )
  await expectUpdateCheckToEnd(page, site)
  expect(await storedFiles(page)).toEqual(filesOf(firstPair))
  site.forgetRequests()
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  await expectUpdateCheckToEnd(page, site)
  expect(site.requestedFiles).toEqual(['latest.json'])
  expect(
    (await openedCopy(page)).messages.filter((message) => message.kind === 'copy-failure'),
  ).toEqual([])
  expect(await storedFiles(page)).toEqual(filesOf(firstPair))
})

test('a first pair survives one failed opening and opens in the second worker without a download', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await changeWorkerScope(context, FAIL_FIRST_OPENING)
  expect((await openCopy(page)).outcome).toEqual(failedForLackOfMemory)
  expect(await storedFiles(page)).toEqual(filesOf(firstPair))
  await context.unroute(COPY_WORKER_ADDRESS)
  site.forgetRequests()
  await startCopy(page, 'retry')
  expect((await openedCopy(page)).outcome).toEqual(opened(firstPair))
  await expectUpdateCheckToEnd(page, site)
  expect(site.requestedFiles).toEqual(['latest.json'])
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
  expect((await openCopy(page)).outcome).toMatchObject(wouldNotOpen)
  expect(await storedFiles(page)).toEqual(filesOf(unopenablePair))
  site.forgetRequests()
  await startCopy(page, 'retry')
  expect((await openedCopy(page)).outcome).toMatchObject(wouldNotOpen)
  expect(site.requestCount(unopenablePair.description.api.file)).toBe(0)
  expect(await storedFiles(page)).toEqual([])
  site.forgetRequests()
  expect((await reopenCopy(page)).outcome).toMatchObject(wouldNotOpen)
  expect(site.requestedFiles).toEqual(['latest.json'])
})

async function expectWaitingTab(secondTab: Page): Promise<void> {
  await expect
    .poll(() =>
      secondTab.evaluate(async () => {
        const { pending = [] } = await navigator.locks.query()
        return pending.length
      }),
    )
    .toBe(1)
}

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
  await expectWaitingTab(secondTab)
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

test('a waiting tab sees a memory download before the next file arrives', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  const { api, database } = firstPair.description
  const releaseApi = site.holdBack(api.file)
  const releaseDatabase = site.holdBack(database.file)
  await page.goto('/')
  await leaveNoRoom(page)
  await startCopy(page)
  await expect.poll(() => site.requestCount(api.file)).toBe(1)
  const second = await context.newPage()
  await startCopy(second)
  await expectWaitingTab(second)
  releaseApi()
  await expect
    .poll(() => messagesFromCopy(second))
    .toContainEqual({
      kind: 'downloading',
      isInMemory: true,
      receivedBytes: api.bytes,
      totalBytes: api.bytes + database.bytes,
    })
  releaseDatabase()
  for (const tab of [page, second])
    expect((await openedCopy(tab)).outcome).toEqual(inMemory(firstPair))
})

for (const visit of ['first', 'returning', 'retry']) {
  for (const blocked of ['shared', 'exclusive', 'CacheStorage.open'] as const) {
    test(`a ${visit} visit answers despite a stalled ${blocked} operation`, async ({
      page,
      context,
    }) => {
      test.setTimeout(65_000)
      const site = await publishedSite(context, firstPair)
      if (visit !== 'first') {
        expect((await openCopy(page)).outcome).toEqual(opened(firstPair))
        await page.evaluate(async () => {
          await navigator.locks.request('browser-copy-stored-files', () => {})
          const copyWindow = window as unknown as CopyWindow
          copyWindow.copyWorker.terminate()
        })
        site.forgetRequests()
      }
      const hasStoredFiles = visit !== 'first' && blocked !== 'CacheStorage.open'
      if (blocked === 'CacheStorage.open') {
        await changeWorkerScope(
          context,
          'CacheStorage.prototype.open = () => new Promise(() => {})',
        )
      } else {
        const holder = await context.newPage()
        await holder.goto('/')
        await holder.evaluate(
          (mode) =>
            new Promise<void>((held) => {
              void navigator.locks.request('browser-copy-stored-files', { mode }, () => {
                held()
                return new Promise<void>(() => {})
              })
            }),
          blocked,
        )
        if (hasStoredFiles) site.isReachable = false
      }
      await startCopy(page, visit === 'retry' ? 'click' : 'first')
      const timeout = hasStoredFiles && blocked === 'shared' ? 5000 : 26000
      await expect
        .poll(() => messagesFromCopy(page), { timeout })
        .toContainEqual(hasStoredFiles ? opened(firstPair) : inMemory(firstPair))
      expect(await commitAnsweredBy(page)).toBe('first')
      await expect
        .poll(
          async () =>
            (await messagesFromCopy(page)).filter((message) => message.kind === 'copy-failure'),
          {
            timeout: 26000,
          },
        )
        .toEqual([
          {
            kind: 'copy-failure',
            problem: 'storage-failed',
            outcome: hasStoredFiles ? 'from-storage' : 'from-memory',
            detail: expect.stringContaining(
              blocked === 'CacheStorage.open' ? blocked : 'browser-copy-stored-files',
            ),
          },
        ])
      expect(site.requestCount(databaseFile)).toBe(hasStoredFiles ? 0 : 1)
    })
  }
}

test('slow storage that keeps making progress can take longer than the opening limit', async ({
  page,
  context,
}) => {
  test.setTimeout(95_000)
  const site = await publishedSite(context, firstPair)
  await changeWorkerScope(
    context,
    `
    const match = Cache.prototype.match
    Cache.prototype.match = async function(...args) {
      await new Promise(resolve => setTimeout(resolve, 8000))
      return match.apply(this, args)
    }
  `,
  )
  await startCopy(page)
  await expect
    .poll(() => messagesFromCopy(page), { timeout: 14500 })
    .toContainEqual({ kind: 'storage-progress' })
  await expect
    .poll(() => messagesFromCopy(page), { timeout: 75_000 })
    .toContainEqual(opened(firstPair))
  expect((await messagesFromCopy(page)).filter(({ kind }) => kind === 'copy-failure')).toEqual([])
  expect(site.requestCount(databaseFile)).toBe(1)
})

test('a tab makes its own download when another never releases the lock', async ({
  page,
  context,
}) => {
  test.setTimeout(60000)
  const site = await publishedSite(context, firstPair)
  await page.goto('/')
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        void navigator.locks.request('browser-copy-download', () => {
          resolve()
          return new Promise(() => {})
        })
      }),
  )
  const second = await context.newPage()
  await startCopy(second)
  await expectWaitingTab(second)
  await expect.poll(() => site.requestCount('latest.json'), { timeout: 25000 }).toBe(1)
  const { messages, outcome } = await openedCopy(second)
  expect(outcome).toEqual(opened(firstPair))
  expect(messages.filter((message) => message.kind === 'copy-failure')).toEqual([
    expect.objectContaining({
      problem: 'storage-failed',
      outcome: 'from-storage',
      detail: expect.stringContaining('browser-copy-download'),
    }),
  ])
})

test('another tab can open while the first tab is still unpacking', async ({ page, context }) => {
  const site = await publishedSite(context, firstPair)
  await changeWorkerScope(
    context,
    `
    Blob.prototype.stream=function(){
      return new ReadableStream({start(){}})
    }`,
  )
  await startCopy(page)
  await expect.poll(() => messagesFromCopy(page)).toContainEqual({ kind: 'opening' })
  await context.unroute(COPY_WORKER_ADDRESS)
  await expect
    .poll(() =>
      page.evaluate(async () => (await navigator.locks.query()).held?.map((lock) => lock.name)),
    )
    .not.toContain('browser-copy-download')
  const second = await context.newPage()
  expect((await openCopy(second)).outcome).toEqual(opened(firstPair))
  expect(site.requestCount(databaseFile)).toBe(1)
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

const unreadableFiles = (
  isReadableAfter: 'the first read' | 'a new download' | 'never',
  suffix = '.bin',
): string =>
  `let isUnreadable = true
  const match = Cache.prototype.match
  Cache.prototype.match = async function (address, ...options) {
    const response = await match.call(this,address,...options)
    if (!response || !isUnreadable || !address.endsWith('${suffix}')) return response
    isUnreadable = ${isReadableAfter !== 'the first read'}
    response.arrayBuffer=()=>Promise.reject(new DOMException('The file could not be read', 'NotReadableError'))
    return response
  }
  const storeFile = Cache.prototype.put
  Cache.prototype.put = function (address, response) {
    if (${isReadableAfter === 'a new download'} && /[/]api-/.test(address)) isUnreadable = false
    return storeFile.call(this, address, response)
  }`

function inMemory(pair: StandInPair): MessageFromCopy {
  const message = opened(pair)
  if (message.kind !== 'opened') throw new Error('Expected an open copy')
  return { ...message, version: { ...message.version, isInMemory: true } }
}

test('an interrupted download and one failed opening leave the files for the next visit', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  site.serveOnceInstead(databaseFile, Buffer.from('short'))
  expect((await openCopy(page)).outcome).toMatchObject({ problem: 'download-stopped' })
  await changeWorkerScope(context, FAIL_FIRST_OPENING)
  await startCopy(page, 'retry')
  expect((await openedCopy(page)).outcome).toEqual(failedForLackOfMemory)
  await context.unroute(COPY_WORKER_ADDRESS)
  site.forgetRequests()
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  await expectUpdateCheckToEnd(page, site)
  expect(site.requestedFiles).toEqual(['latest.json'])
})

test('an older opening failure cannot hide a verified download that storage loses', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.forgetRequests()
  site.publish(newerPair)
  await changeWorkerScope(
    context,
    FAIL_FIRST_OPENING +
      `
    const match = Cache.prototype.match
    Cache.prototype.match = function(address,...options) {
      if (address.endsWith('/${newerPair.description.database.file}')) return Promise.resolve(undefined)
      return match.call(this,address,...options)
    }`,
  )
  expect((await reopenCopy(page)).outcome).toEqual(inMemory(newerPair))
  expect(await commitAnsweredBy(page)).toBe('newer')
  expect(site.requestedFiles).toEqual(['latest.json', newerPair.description.database.file])
})

test('a stalled update read leaves the previous pair available offline', async ({
  page,
  context,
}) => {
  test.setTimeout(65_000)
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.publish(newerPair)
  await reopenCopy(page)
  await expectUpdateCheckToEnd(page, site)
  await page.reload()
  site.isReachable = false
  await changeWorkerScope(
    context,
    `
    const match = Cache.prototype.match
    Cache.prototype.match = function(address, ...options) {
      if (address.endsWith('/${newerPair.description.database.file}')) return new Promise(() => {})
      return match.call(this, address, ...options)
    }
  `,
  )
  await startCopy(page)
  await expect
    .poll(() => messagesFromCopy(page), { timeout: 26000 })
    .toContainEqual(opened(firstPair))
  expect(await commitAnsweredBy(page)).toBe('first')
  expect((await messagesFromCopy(page)).filter(({ kind }) => kind === 'copy-failure')).toEqual([
    expect.objectContaining({
      problem: 'storage-failed',
      outcome: 'older-data',
      detail: expect.stringContaining('Cache.match'),
    }),
  ])
  expect(await storedFiles(page)).toEqual(filesOf(firstPair, newerPair))
})

test('an unreadable update beside working data costs just one replacement download', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000)
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.publish(newerPair)
  await reopenCopy(page)
  await expectUpdateCheckToEnd(page, site)
  await changeWorkerScope(context, unreadableFiles('never', newerPair.description.database.file))
  site.forgetRequests()
  for (const count of [1, 2, 3]) {
    expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
    await expectUpdateCheckToEnd(page, site)
    expect(site.requestCount('latest.json')).toBe(count)
    expect(site.requestCount(newerPair.description.database.file)).toBe(1)
    const failures = (await openedCopy(page)).messages.filter(
      (message) => message.kind === 'copy-failure',
    )
    expect(failures).toEqual([
      {
        kind: 'copy-failure',
        problem: 'storage-failed',
        outcome: 'older-data',
        detail: expect.stringContaining('NotReadableError'),
      },
    ])
  }
  await context.unroute(COPY_WORKER_ADDRESS)
  expect((await reopenCopy(page)).outcome).toEqual(opened(newerPair))
})

test('an unexpected storage error is reported while the verified pair opens in memory', async ({
  page,
  context,
}) => {
  await publishedSite(context, firstPair)
  await changeWorkerScope(
    context,
    "Cache.prototype.put = () => {throw new Error('unexpected write error')}",
  )
  const { messages, outcome } = await openCopy(page)
  expect(outcome).toEqual(inMemory(firstPair))
  expect(messages).toContainEqual(
    expect.objectContaining({
      kind: 'copy-failure',
      problem: 'storage-failed',
      outcome: 'from-memory',
      detail: expect.stringContaining('unexpected write error'),
    }),
  )
})

test('one failed read of a stored file costs no download', async ({ page, context }) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.forgetRequests()
  await changeWorkerScope(context, unreadableFiles('the first read'))
  const { messages, outcome } = await reopenCopy(page)
  expect(outcome).toEqual(opened(firstPair))
  expect(messages.filter((message) => message.kind === 'copy-failure')).toEqual([
    expect.objectContaining({
      problem: 'storage-failed',
      outcome: 'from-storage',
    }),
  ])
  expect(messages.map(({ kind }) => kind)).not.toContain('downloading')
  expect(site.requestedFiles).toEqual(['latest.json'])
})

test('a failed read without a connection keeps the pair for the next visit', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.isReachable = false
  await changeWorkerScope(context, unreadableFiles('never'))
  expect((await reopenCopy(page)).outcome).toMatchObject({
    kind: 'not-opened',
    problem: 'copy-unreachable',
  })
  expect(await storedFiles(page)).toEqual(filesOf(firstPair))
  await context.unroute(COPY_WORKER_ADDRESS)
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
})

test('stored files that cannot be read are replaced by a download on that visit', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.forgetRequests()
  await changeWorkerScope(context, unreadableFiles('a new download'))
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  expect(site.requestedFiles).toEqual(['latest.json', ...filesOf(firstPair)])
  expect(await commitAnsweredBy(page)).toBe('first')
})

test('files still unreadable after a download open from memory without another download', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.forgetRequests()
  await changeWorkerScope(context, unreadableFiles('never'))
  expect((await reopenCopy(page)).outcome).toEqual(inMemory(firstPair))
  expect(await commitAnsweredBy(page)).toBe('first')
  expect(site.requestCount(firstPair.description.database.file)).toBe(1)
  expect(await storedFiles(page)).toEqual(filesOf(firstPair))

  await context.unroute(COPY_WORKER_ADDRESS)
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
})

test('files that could not be read, and are then lost, are downloaded again', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  await changeWorkerScope(context, unreadableFiles('never'))
  await reopenCopy(page)
  await context.unroute(COPY_WORKER_ADDRESS)
  const databaseFile = firstPair.description.database.file
  await changeStoredFile(page, databaseFile, null)
  site.forgetRequests()
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  expect(site.requestedFiles).toContain(databaseFile)
  site.forgetRequests()
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  await expectUpdateCheckToEnd(page, site)
  expect(site.requestedFiles).toEqual(['latest.json'])
})

test('storage that refuses the site leaves the copy in memory', async ({ page, context }) => {
  const site = await publishedSite(context, firstPair)
  await changeWorkerScope(
    context,
    `CacheStorage.prototype.open = () =>
      Promise.reject(new DOMException('The operation is insecure.', 'SecurityError'))`,
  )
  expect((await openCopy(page)).outcome).toEqual(inMemory(firstPair))
  expect(site.requestedFiles).toEqual(['latest.json', ...filesOf(firstPair)])
  expect(await storedFiles(page)).toEqual([])
})

test('running out of room while writing opens the verified pair in memory once', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await changeWorkerScope(
    context,
    `const put=Cache.prototype.put
 Cache.prototype.put=function(address, response){
   if(address.endsWith('.bin'))throw new DOMException('No more room','QuotaExceededError')
   return put.call(this,address,response)
 }`,
  )
  const { outcome, messages } = await openCopy(page)
  expect(outcome).toEqual(inMemory(firstPair))
  expect(messages).toContainEqual(
    expect.objectContaining({ kind: 'copy-failure', problem: 'no-room', outcome: 'from-memory' }),
  )
  expect(site.requestedFiles).toEqual(['latest.json', ...filesOf(firstPair)])
  expect(await commitAnsweredBy(page)).toBe('first')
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
  failedFiles: `${firstPair.description.api.sha256} ${firstPair.description.database.sha256}`,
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
  const { outcome, messages } = await reopenCopy(page)
  expect(outcome).toEqual(opened(newerPair))
  expect(messages.filter((message) => message.kind === 'copy-failure')).toEqual([
    {
      kind: 'copy-failure',
      problem: 'would-not-open',
      outcome: 'from-storage',
      detail: failedForLackOfMemory.detail,
    },
  ])
  await expect.poll(() => storedFiles(page)).toEqual(filesOf(newerPair))
})

async function setQuota(page: Page, quotaSize?: number): Promise<void> {
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Storage.overrideQuotaForOrigin', {
    origin: new URL(page.url()).origin,
    ...(quotaSize === undefined ? {} : { quotaSize }),
  })
}

const leaveNoRoom = (page: Page): Promise<void> => setQuota(page, 1)

async function limitRoom(page: Page, additionalBytes: number | null): Promise<void> {
  const { usage = 0 } = await page.evaluate(() => navigator.storage.estimate())
  await setQuota(page, additionalBytes === null ? undefined : usage + additionalBytes)
}

test('a browser with too little room uses memory until it has room', async ({ page, context }) => {
  const site = await publishedSite(context, firstPair)
  await page.goto('/')
  await limitRoom(page, 1000)
  expect((await openCopy(page)).outcome).toEqual(inMemory(firstPair))
  expect(await storedFiles(page)).toEqual([])
  expect(site.requestedFiles).toEqual(['latest.json', ...filesOf(firstPair)])
  site.publish(newerPair)
  expect((await reopenCopy(page)).outcome).toEqual(inMemory(newerPair))
  site.publish(firstPair)
  await limitRoom(page, null)
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
})

test('a newer pair without room beside the stored one is not downloaded, until there is room', async ({
  page,
  context,
}) => {
  const site = await publishedSite(context, firstPair)
  await openCopy(page)
  site.publish(newerPair)
  site.forgetRequests()
  await limitRoom(page, 1_000)
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  await expectUpdateCheckToEnd(page, site)
  await expect
    .poll(async () => (await openedCopy(page)).messages)
    .toContainEqual(
      expect.objectContaining({ kind: 'copy-failure', problem: 'no-room', outcome: 'older-data' }),
    )
  expect((await reopenCopy(page)).outcome).toEqual(opened(firstPair))
  await expectUpdateCheckToEnd(page, site)
  expect(new Set(site.requestedFiles)).toEqual(new Set(['latest.json']))
  expect(await storedFiles(page)).toEqual(filesOf(firstPair))

  await limitRoom(page, null)
  await reopenCopy(page)
  await expect.poll(() => storedFiles(page)).toEqual(filesOf(firstPair, newerPair))
  expect((await reopenCopy(page)).outcome).toEqual(opened(newerPair))
})

test('a browser with little more room than the pair needs keeps the copy, whatever it says of its room', async ({
  page,
  context,
}) => {
  const largePair = standInPair({
    apiCommit: 'large',
    answers: [
      {
        path: '/v1/large',
        status: 200,
        location: null,
        body: randomBytes(300_000).toString('hex'),
      },
    ],
  })
  const { api, database } = largePair.description
  await publishedSite(context, largePair)
  await changeWorkerScope(
    context,
    'Object.defineProperty(navigator, "storage", { value: undefined })',
  )
  await page.goto('/')
  await limitRoom(page, api.bytes + database.bytes + 100_000)
  expect((await openCopy(page)).outcome).toEqual(opened(largePair))
  expect((await reopenCopy(page)).outcome).toEqual(opened(largePair))
})

for (const { fault, breakNextPair } of [
  { fault: 'does not open', breakNextPair: () => Promise.resolve() },
  {
    fault: 'has lost its files',
    breakNextPair: (page: Page) =>
      changeStoredFile(page, unopenablePair.description.database.file, null),
  },
]) {
  test(`full storage does not keep the page from the working pair when a newer one ${fault}`, async ({
    page,
    context,
  }) => {
    const site = await publishedSite(context, firstPair)
    await openCopy(page)
    site.publish(unopenablePair)
    await reopenCopy(page)
    await expectUpdateCheckToEnd(page, site)
    expect(await storedFiles(page)).toEqual(filesOf(firstPair, unopenablePair))
    await breakNextPair(page)
    await leaveNoRoom(page)
    const expectWorkingPair = async (): Promise<void> => {
      const first = await reopenCopy(page)
      if (fault === 'does not open') {
        expect(first.outcome).toMatchObject({ problem: 'would-not-open' })
        await startCopy(page, 'retry')
      }
      expect((await openedCopy(page)).outcome).toEqual(opened(firstPair))
      expect(await commitAnsweredBy(page)).toBe('first')
    }
    await expectWorkingPair()
    await expectUpdateCheckToEnd(page, site)
    await expect
      .poll(async () => (await openedCopy(page)).messages)
      .toContainEqual(
        expect.objectContaining({
          kind: 'copy-failure',
          problem: 'no-room',
          outcome: 'older-data',
        }),
      )
    await expectWorkingPair()
  })
}
