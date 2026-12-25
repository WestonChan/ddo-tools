import type { CopyVersion, DownloadProgress } from './copyMessages'
import type { CopyProblem } from './copyProblems'

export type GameDataAnswerer =
  | { kind: 'server'; problem: CopyProblem | null; detail: string | null }
  | { kind: 'opening-copy'; download: DownloadProgress | null }
  | { kind: 'copy'; version: CopyVersion }

const QUERY_STRING = /\?[^\s"')]*/g

const listeners = new Set<() => void>()

let answerer: GameDataAnswerer = { kind: 'server', problem: null, detail: null }

export function currentAnswerer(): GameDataAnswerer {
  return answerer
}

export function reportAnswerer(nextAnswerer: GameDataAnswerer): void {
  answerer =
    nextAnswerer.kind === 'server'
      ? { ...nextAnswerer, detail: withoutQueryStrings(nextAnswerer.detail) }
      : nextAnswerer
  listeners.forEach((listener) => listener())
}

function withoutQueryStrings(detail: string | null): string | null {
  return detail && detail.replace(QUERY_STRING, '')
}

export function subscribeToAnswerer(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
