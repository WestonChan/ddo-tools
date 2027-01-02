import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { expect, type BrowserContext, type Page, type Request } from '@playwright/test'
import type { PairDescription, PublishedFile } from '../src/lib/browserCopy/pairDescription'
import {
  PUBLISHED_COPY_ADDRESS,
  READABLE_ANSWER_SHAPES,
  READABLE_COPY_FORMAT,
} from '../src/lib/browserCopy/readableCopy'
import { capturedAnswer, capturedRequest } from '../src/test/capturedAnswer'

const DESCRIPTION_FILE = 'latest.json'
const MISSING_FILE_ANSWER = capturedAnswer('src/lib/api/fixtures/missing-item.json')

export interface StandInAnswer {
  path: string
  status: number
  location: string | null
  body: string
}

export interface StandInPair {
  description: PairDescription
  contentsByFile: Map<string, Buffer>
}

export function answersFromCaptures(captureFiles: string[]): StandInAnswer[] {
  return captureFiles.map((file) => {
    const { status, body } = capturedAnswer(file)
    return { path: capturedRequest(file).path, status, location: null, body }
  })
}

export function answerTo(
  pathAndQuery: string,
  answers: StandInAnswer[],
): StandInAnswer | undefined {
  const parse = (address: string): URL => new URL(address, 'https://stand-in.invalid')
  const asked = parse(pathAndQuery)
  return answers.find(({ path }) => {
    const { pathname, searchParams } = parse(path)
    return (
      pathname === asked.pathname &&
      [...searchParams].every(([name, value]) => asked.searchParams.getAll(name).includes(value))
    )
  })
}

const ANSWERING_API_MODULE = `
${answerTo.toString()}
export async function openGameDataApi(description, databaseFile) {
  const answers = JSON.parse(new TextDecoder().decode(databaseFile))
  answers.push({
    path: '/v1/version',
    status: 200,
    location: null,
    body: JSON.stringify({ api_commit: description.api_commit }),
  })
  return {
    answer(pathAndQuery) {
      const found = answerTo(pathAndQuery, answers)
      if (!found) throw new Error('The stand-in copy has no answer for ' + pathAndQuery)
      return {
        status: found.status,
        location: found.location,
        body: new TextEncoder().encode('head' + found.body).subarray(4),
      }
    },
  }
}
`

export const UNOPENABLE_API_MODULE = `
export async function openGameDataApi() {
  throw new Error('The stand-in copy does not open')
}
`

function publishedFile(kind: string, contents: Buffer, unpackedBytes: number): PublishedFile {
  const sha256 = createHash('sha256').update(contents).digest('hex')
  return {
    file: `${kind}-${sha256.slice(0, 16)}.bin`,
    sha256,
    bytes: contents.length,
    unpacked_bytes: unpackedBytes,
  }
}

export function standInPair({
  apiCommit,
  answers = [],
  apiModule = ANSWERING_API_MODULE,
  answerShapes = READABLE_ANSWER_SHAPES,
}: {
  apiCommit: string
  answers?: StandInAnswer[]
  apiModule?: string
  answerShapes?: string
}): StandInPair {
  const apiContents = gzipSync(apiModule)
  const databaseContents = Buffer.from(JSON.stringify(answers))
  const api = publishedFile('api', apiContents, apiModule.length)
  const database = publishedFile('database', databaseContents, databaseContents.length)
  return {
    description: {
      format: READABLE_COPY_FORMAT,
      answer_shapes: answerShapes,
      api,
      database,
      api_commit: apiCommit,
      dataset: { built_at: '2026-12-25T02:32:35Z' },
    },
    contentsByFile: new Map([
      [api.file, apiContents],
      [database.file, databaseContents],
    ]),
  }
}

export class PublishedSite {
  readonly requestedFiles: string[] = []
  isReachable = true
  private requestCountBeforeVisit = 0
  private publishedPair: StandInPair
  private readonly otherContentsOnce = new Map<string, Buffer>()
  private readonly releasesByHeldFile = new Map<string, Promise<void>>()

  constructor(publishedPair: StandInPair) {
    this.publishedPair = publishedPair
  }

  private earlierPairs: StandInPair[] = []

  publish(pair: StandInPair, earlierPairs: StandInPair[] = []): void {
    this.earlierPairs = earlierPairs
    this.publishedPair = pair
  }

  serveOnceInstead(file: string, contents: Buffer): void {
    this.otherContentsOnce.set(file, contents)
  }

  holdBack(file: string): () => void {
    let release: () => void = () => {}
    this.releasesByHeldFile.set(
      file,
      new Promise((resolve) => {
        release = resolve
      }),
    )
    return release
  }

  requestCount(file: string): number {
    return this.requestedFiles.filter((requestedFile) => requestedFile === file).length
  }

  hasReadDescriptionThisVisit(): boolean {
    return this.requestedFiles.slice(this.requestCountBeforeVisit).includes(DESCRIPTION_FILE)
  }

  forgetRequests(): void {
    this.requestedFiles.length = 0
    this.requestCountBeforeVisit = 0
  }

  async serveTo(visitor: BrowserContext | Page): Promise<void> {
    const noteVisit = (request: Request): void => {
      if (request.isNavigationRequest()) this.requestCountBeforeVisit = this.requestedFiles.length
    }
    if ('newPage' in visitor) visitor.on('request', noteVisit)
    else visitor.on('request', noteVisit)
    await visitor.route(`${PUBLISHED_COPY_ADDRESS}**`, async (route) => {
      const file = route.request().url().slice(PUBLISHED_COPY_ADDRESS.length)
      this.requestedFiles.push(file)
      if (!this.isReachable) return route.abort('internetdisconnected')
      await this.releasesByHeldFile.get(file)
      const contents = this.otherContentsOnce.get(file) ?? this.contentsOf(file)
      this.otherContentsOnce.delete(file)
      const headers = { 'access-control-allow-origin': '*' }
      await (contents
        ? route.fulfill({ status: 200, headers, body: contents })
        : route.fulfill({ ...MISSING_FILE_ANSWER, headers }))
    })
  }

  private contentsOf(file: string): Buffer | undefined {
    const pairs = [this.publishedPair, ...this.earlierPairs]
    if (file !== DESCRIPTION_FILE)
      return pairs.find((pair) => pair.contentsByFile.has(file))?.contentsByFile.get(file)
    const earlier_pairs = this.earlierPairs.map((pair) => pair.description)
    return Buffer.from(
      JSON.stringify({
        ...this.publishedPair.description,
        earlier_pairs: earlier_pairs.length ? earlier_pairs : undefined,
      }),
    )
  }
}

export async function expectUpdateCheckToEnd(page: Page, site: PublishedSite): Promise<void> {
  await expect.poll(() => site.hasReadDescriptionThisVisit()).toBe(true)
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { held = [], pending = [] } = await navigator.locks.query()
        return [...held, ...pending].map(({ name }) => name)
      }),
    )
    .toEqual([])
}
