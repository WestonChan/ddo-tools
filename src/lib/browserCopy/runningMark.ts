import { isRecord } from '../isRecord'
import { createPersistedValue } from '../persistedState'

interface RunningMark {
  isRunning: boolean
  closedPages: 0 | 1 | 2
}

const clean: RunningMark = { isRunning: false, closedPages: 0 }

const runningMarkStore = createPersistedValue<RunningMark>({
  storageArea: 'sessionStorage',
  storageKey: 'ddo-browser-copy-is-running',
  codec: 'json',
  defaultValue: clean,
  validatedValue(candidate) {
    if (typeof candidate === 'boolean') return { ...clean, isRunning: candidate }
    if (!isRecord(candidate)) return undefined
    const { isRunning, closedPages } = candidate
    if (
      typeof isRunning !== 'boolean' ||
      (closedPages !== 0 && closedPages !== 1 && closedPages !== 2)
    )
      return undefined
    return { isRunning, closedPages }
  },
})

export function countClosedPages(): number {
  const { isRunning, closedPages } = runningMarkStore.snapshot()
  if (closedPages === 2) return 2
  const count = isRunning ? (closedPages === 0 ? 1 : 2) : 0
  runningMarkStore.save({ isRunning: false, closedPages: count })
  return count
}

export function resumeClosedPage(): void {
  if (runningMarkStore.snapshot().closedPages === 2)
    runningMarkStore.save({ isRunning: false, closedPages: 1 })
}

export function clearClosedPages(): void {
  runningMarkStore.save({ ...runningMarkStore.snapshot(), closedPages: 0 })
}

export function markCopyAsRunning(): () => void {
  const saveMark = (): void => {
    runningMarkStore.save({
      ...runningMarkStore.snapshot(),
      isRunning: document.visibilityState === 'visible',
    })
  }
  const leave = (): void => {
    runningMarkStore.save(clean)
  }
  saveMark()
  document.addEventListener('visibilitychange', saveMark)
  window.addEventListener('pageshow', saveMark)
  window.addEventListener('pagehide', leave)
  return () => {
    document.removeEventListener('visibilitychange', saveMark)
    window.removeEventListener('pageshow', saveMark)
    window.removeEventListener('pagehide', leave)
    runningMarkStore.save({ ...runningMarkStore.snapshot(), isRunning: false })
  }
}
