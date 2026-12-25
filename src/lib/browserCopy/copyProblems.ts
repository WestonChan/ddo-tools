import type { PairRefusal } from './pairDescription'

export type CopyProblem =
  | PairRefusal
  | 'storage-refused'
  | 'copy-unreachable'
  | 'file-missing'
  | 'download-stopped'
  | 'download-damaged'
  | 'would-not-open'

export class CopyError extends Error {
  readonly problem: CopyProblem

  constructor(problem: CopyProblem, detail: string, options?: ErrorOptions) {
    super(detail, options)
    this.name = 'CopyError'
    this.problem = problem
  }
}

export function errorText(error: unknown): string {
  if (error instanceof CopyError) return error.message
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error)
}
