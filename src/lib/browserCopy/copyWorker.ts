export type CopyAttempt = 'first' | 'click' | 'retry' | 'reload' | { failedFiles: string }

export function startCopyWorker(attempt: CopyAttempt = 'first'): Worker {
  return new Worker(new URL('./browserCopy.worker.ts', import.meta.url), {
    type: 'module',
    name: typeof attempt === 'string' ? attempt : attempt.failedFiles,
  })
}
