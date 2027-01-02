import { textWithoutUrlDetails } from '../urlWithoutQueryOrFragment'
import type { CopyVersion, DownloadProgress } from './copyMessages'
import { COPY_PROBLEM_CAUSES, type CopyError, type CopyProblem } from './copyProblems'

const COMMIT_SHOWN_LENGTH = 7
const DATE_SHOWN_LENGTH = 10
const DETAIL_SHOWN_MAX_LENGTH = 200

export type GameDataAnswerer =
  | { kind: 'chosen-api' }
  | { kind: 'no-copy'; problem: CopyProblem; detail: string }
  | { kind: 'opening-copy'; download: DownloadProgress | null }
  | { kind: 'copy'; version: CopyVersion }

const listeners = new Set<() => void>()

let answerer: GameDataAnswerer = { kind: 'chosen-api' }

export function currentAnswerer(): GameDataAnswerer {
  return answerer
}

export function reportAnswerer(nextAnswerer: GameDataAnswerer): void {
  answerer =
    nextAnswerer.kind === 'no-copy'
      ? {
          ...nextAnswerer,
          detail: textWithoutUrlDetails(nextAnswerer.detail),
        }
      : nextAnswerer
  listeners.forEach((listener) => listener())
}

export interface CopyFailure {
  problem: CopyProblem
  detail: string
  outcome: 'second-try' | 'message' | 'older-data' | 'from-memory'
}

const failureListeners = new Set<(failure: CopyFailure) => void>()
const reportedProblems = new Set<CopyProblem>()

export function reportCopyFailure(error: CopyError, outcome: CopyFailure['outcome']): void {
  const failure = { problem: error.problem, detail: textWithoutUrlDetails(error.message), outcome }
  failureListeners.forEach((listener) => listener(failure))
}

export function subscribeToCopyFailures(listener: (failure: CopyFailure) => void): () => void {
  failureListeners.add(listener)
  return () => {
    failureListeners.delete(listener)
  }
}

export function confirmCopyReport(problem: CopyProblem): void {
  if (reportedProblems.has(problem)) return
  reportedProblems.add(problem)
  listeners.forEach((listener) => listener())
}

export function wasCopyReported(problem: CopyProblem): boolean {
  return reportedProblems.has(problem)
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
      const { apiCommit, builtAt, isInMemory } = answerer.version
      return `from the copy in this browser, commit ${apiCommit.slice(0, COMMIT_SHOWN_LENGTH)}, data of ${builtAt.slice(0, DATE_SHOWN_LENGTH)}${isInMemory ? ', kept only while this page is open' : ''}`
    }
    case 'opening-copy':
      return 'from nowhere yet, the copy in this browser was still being opened'
    case 'chosen-api':
      return 'from the API this site was built with'
    case 'no-copy': {
      const cause = `from nowhere, because ${COPY_PROBLEM_CAUSES[answerer.problem]}`
      return answerer.detail
        ? `${cause} (${answerer.detail.slice(0, DETAIL_SHOWN_MAX_LENGTH)})`
        : cause
    }
  }
}
