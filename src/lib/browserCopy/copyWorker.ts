export type CopyAttempt = 'first' | 'retry' | 'reload'

export function startCopyWorker(attempt: CopyAttempt = 'first'): Worker {
  return new Worker(new URL('./browserCopy.worker.ts', import.meta.url), {
    type: 'module',
    name: attempt,
  })
}
