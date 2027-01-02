import { createPersistedValue } from '../persistedState'

const runningMarkStore = createPersistedValue<boolean>({
  storageArea: 'sessionStorage',
  storageKey: 'ddo-browser-copy-is-running',
  codec: 'json',
  defaultValue: false,
  validatedValue: (candidate) => (typeof candidate === 'boolean' ? candidate : undefined),
})

export function hasClosedPageMark(): boolean {
  return runningMarkStore.snapshot()
}

export function clearClosedPageMark(): void {
  runningMarkStore.save(false)
}

export function markCopyAsRunning(): () => void {
  const saveMark = (): void => {
    runningMarkStore.save(document.visibilityState === 'visible')
  }
  saveMark()
  document.addEventListener('visibilitychange', saveMark)
  window.addEventListener('pageshow', saveMark)
  window.addEventListener('pagehide', clearClosedPageMark)
  return () => {
    document.removeEventListener('visibilitychange', saveMark)
    window.removeEventListener('pageshow', saveMark)
    window.removeEventListener('pagehide', clearClosedPageMark)
    clearClosedPageMark()
  }
}
