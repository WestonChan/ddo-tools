import type { CopyProblem } from './copyProblems'

export interface CopyVersion {
  apiCommit: string
  builtAt: string
  isInMemory?: true
}

export interface DownloadProgress {
  receivedBytes: number
  totalBytes: number
  isInMemory?: true
}

export type CopyRecovery = 'older-data' | 'from-memory' | 'from-storage'

export type MessageFromCopy =
  | ({ kind: 'downloading' } & DownloadProgress)
  | { kind: 'checking' }
  | { kind: 'storage-progress' }
  | { kind: 'opening' }
  | {
      kind: 'copy-failure'
      problem: CopyProblem
      detail: string
      outcome: CopyRecovery
    }
  | { kind: 'opened'; version: CopyVersion }
  | { kind: 'not-opened'; problem: CopyProblem; detail: string; failedFiles?: string }
  | {
      kind: 'answered'
      questionNumber: number
      status: number
      location: string | null
      body: Uint8Array<ArrayBuffer>
    }
  | { kind: 'could-not-answer'; questionNumber: number; detail: string }

export interface QuestionForCopy {
  questionNumber: number
  pathAndQuery: string
}
