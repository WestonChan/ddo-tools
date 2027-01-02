export const COPY_PROBLEM_CAUSES = {
  'code-not-loaded': 'the part of the site that opens the copy did not load',
  'page-was-closed':
    'a page that had the copy open was not closed in the usual way, as when memory runs out',
  'unsupported-browser': 'this browser lacks something the copy needs',
  'storage-refused': 'this browser did not let the site store the copy',
  'storage-failed': 'browser storage failed or stopped responding',
  'no-room': 'this browser had too little room to keep the copy',
  'copy-unreachable': 'the published copy could not be reached',
  'malformed-description': 'the description of the published copy could not be read',
  'unknown-format': 'the published copy is in a format this version of the site does not know',
  'other-answer-shapes':
    'the published copy gives answers this version of the site was not written for',
  'file-missing': 'a file of the published copy was missing',
  'download-stopped': 'the download of the copy stopped before its end',
  'download-damaged': 'the downloaded copy did not match its description',
  'would-not-open': 'the copy did not open',
  'opening-too-slow': 'the copy took too long to open',
  'worker-stopped': 'the background script that holds the copy stopped',
  'answer-failed': 'the copy failed while answering',
  'answer-too-slow': 'the copy took too long to answer',
} as const

export type CopyProblem = keyof typeof COPY_PROBLEM_CAUSES

export class CopyError extends Error {
  readonly problem: CopyProblem
  readonly failedFiles?: string

  constructor(
    problem: CopyProblem,
    detail: string,
    options?: ErrorOptions & { failedFiles?: string },
  ) {
    super(detail, options)
    this.name = 'CopyError'
    this.problem = problem
    this.failedFiles = options?.failedFiles
  }
}

export function errorText(error: unknown): string {
  if (error instanceof CopyError) return error.message
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error)
}
