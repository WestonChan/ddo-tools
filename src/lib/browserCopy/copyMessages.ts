import type { CopyProblem } from './copyProblems'

export interface CopyVersion {
  apiCommit: string
  builtAt: string
}

export interface DownloadProgress {
  receivedBytes: number
  totalBytes: number
}

export type MessageFromCopy =
  | ({ kind: 'downloading' } & DownloadProgress)
  | { kind: 'opening' }
  | { kind: 'opened'; version: CopyVersion }
  | { kind: 'not-opened'; problem: CopyProblem; detail: string }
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
