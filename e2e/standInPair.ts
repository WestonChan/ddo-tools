import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import type { BrowserContext } from '@playwright/test'
import type { PairDescription, PublishedFile } from '../src/lib/browserCopy/pairDescription'
import {
  PUBLISHED_COPY_ADDRESS,
  READABLE_ANSWER_SHAPES,
  READABLE_COPY_FORMAT,
} from '../src/lib/browserCopy/readableCopy'
import { capturedAnswer, capturedRequest } from '../src/test/capturedAnswer'

const DESCRIPTION_FILE = 'latest.json'
const MISSING_FILE_ANSWER = capturedAnswer('src/lib/api/fixtures/missing-item.json')

interface StandInAnswer {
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

const ANSWERING_API_MODULE = `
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
      const found = answers.find(({ path }) => path === pathAndQuery)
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
  throw new RuntimeError('The stand-in copy does not open')
}
class RuntimeError extends Error {}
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
  private publishedPair: StandInPair
  private readonly otherContentsOnce = new Map<string, Buffer>()
  private readonly releasesByHeldFile = new Map<string, Promise<void>>()

  constructor(publishedPair: StandInPair) {
    this.publishedPair = publishedPair
  }

  publish(pair: StandInPair): void {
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

  forgetRequests(): void {
    this.requestedFiles.length = 0
  }

  async serveTo(context: BrowserContext): Promise<void> {
    await context.route(`${PUBLISHED_COPY_ADDRESS}**`, async (route) => {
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
    const { description, contentsByFile } = this.publishedPair
    return file === DESCRIPTION_FILE
      ? Buffer.from(JSON.stringify(description))
      : contentsByFile.get(file)
  }
}
