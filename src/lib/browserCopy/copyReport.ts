import { textWithoutUrlDetails } from '../urlWithoutQueryOrFragment'
import type { CopyVersion, DownloadProgress } from './copyMessages'
import { COPY_PROBLEM_CAUSES, type CopyProblem } from './copyProblems'

const COMMIT_SHOWN_LENGTH = 7
const DATE_SHOWN_LENGTH = 10
const DETAIL_SHOWN_MAX_LENGTH = 200

export type GameDataAnswerer =
  | { kind: 'server'; problem: CopyProblem | null; detail: string | null }
  | { kind: 'opening-copy'; download: DownloadProgress | null }
  | { kind: 'copy'; version: CopyVersion }

const listeners = new Set<() => void>()

let answerer: GameDataAnswerer = { kind: 'server', problem: null, detail: null }

export function currentAnswerer(): GameDataAnswerer {
  return answerer
}

export function reportAnswerer(nextAnswerer: GameDataAnswerer): void {
  answerer =
    nextAnswerer.kind === 'server'
      ? {
          ...nextAnswerer,
          detail: nextAnswerer.detail && textWithoutUrlDetails(nextAnswerer.detail),
        }
      : nextAnswerer
  listeners.forEach((listener) => listener())
}

export function subscribeToAnswerer(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function currentAnswererText(): string {
  switch (answerer.kind) {
    case 'copy': {
      const { apiCommit, builtAt } = answerer.version
      return `from the copy in this browser, commit ${apiCommit.slice(0, COMMIT_SHOWN_LENGTH)}, data of ${builtAt.slice(0, DATE_SHOWN_LENGTH)}`
    }
    case 'opening-copy':
      return 'from nowhere yet, the copy in this browser was still being opened'
    case 'server': {
      if (!answerer.problem) return 'from the server'
      const cause = `from the server, because ${COPY_PROBLEM_CAUSES[answerer.problem]}`
      return answerer.detail
        ? `${cause} (${answerer.detail.slice(0, DETAIL_SHOWN_MAX_LENGTH)})`
        : cause
    }
  }
}
