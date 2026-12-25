import { createPersistedValue } from '../persistedState'

const runningMarkStore = createPersistedValue<boolean>({
  storageArea: 'sessionStorage',
  storageKey: 'ddo-browser-copy-is-running',
  codec: 'json',
  defaultValue: false,
  validatedValue: (candidate) => (typeof candidate === 'boolean' ? candidate : undefined),
})

export function takeClosedPageMark(): boolean {
  const wasClosedByBrowser = runningMarkStore.snapshot()
  runningMarkStore.save(false)
  return wasClosedByBrowser
}

export function markCopyAsRunning(): () => void {
  const saveMark = (): void => {
    runningMarkStore.save(document.visibilityState === 'visible')
  }
  const clearMark = (): void => {
    runningMarkStore.save(false)
  }
  saveMark()
  document.addEventListener('visibilitychange', saveMark)
  window.addEventListener('pageshow', saveMark)
  window.addEventListener('pagehide', clearMark)
  return () => {
    document.removeEventListener('visibilitychange', saveMark)
    window.removeEventListener('pageshow', saveMark)
    window.removeEventListener('pagehide', clearMark)
    clearMark()
  }
}
