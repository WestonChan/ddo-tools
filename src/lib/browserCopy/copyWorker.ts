export function startCopyWorker(): Worker {
  return new Worker(new URL('./browserCopy.worker.ts', import.meta.url), {
    type: 'module',
    name: 'game-data-copy',
  })
}
