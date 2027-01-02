import '@testing-library/jest-dom/vitest'
import { beforeEach, vi } from 'vitest'
import { answerFromServer, chooseAnswerSource } from '../lib/api/answerSource'
import { resetPersistedStateForTests } from '../lib/persistedState'

vi.mock('@sentry/react', () => ({
  init: vi.fn(),
  browserTracingIntegration: vi.fn(() => ({})),
  replayIntegration: vi.fn(() => ({})),
  addIntegration: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
  setTag: vi.fn(),
  lastEventId: vi.fn(() => undefined),
  getClient: vi.fn(() => undefined),
}))

if (
  typeof globalThis.localStorage === 'undefined' ||
  typeof globalThis.localStorage.getItem !== 'function'
) {
  const storedValuesByKey: Record<string, string> = {}
  globalThis.localStorage = {
    getItem: (key: string) => storedValuesByKey[key] ?? null,
    setItem: (key: string, value: string) => {
      storedValuesByKey[key] = value
    },
    removeItem: (key: string) => {
      delete storedValuesByKey[key]
    },
    clear: () => {
      for (const k in storedValuesByKey) delete storedValuesByKey[k]
    },
    get length() {
      return Object.keys(storedValuesByKey).length
    },
    key: (i: number) => Object.keys(storedValuesByKey)[i] ?? null,
  }
}

if (typeof Range !== 'undefined' && typeof Range.prototype.getBoundingClientRect !== 'function') {
  Range.prototype.getBoundingClientRect = () => new DOMRect()
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  Object.defineProperties(document.documentElement, {
    clientWidth: { configurable: true, get: () => window.innerWidth },
    clientHeight: { configurable: true, get: () => window.innerHeight },
  })
}

if (typeof window !== 'undefined') {
  window.scrollTo = vi.fn()
}

if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = () => ({
    matches: false,
    media: '',
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })
}

if (typeof globalThis.IntersectionObserver === 'undefined') {
  globalThis.IntersectionObserver = class {
    readonly root = null
    readonly rootMargin = ''
    readonly thresholds = []
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): IntersectionObserverEntry[] {
      return []
    }
  }
}

beforeEach(() => {
  chooseAnswerSource(() => answerFromServer)
  localStorage.clear()
  sessionStorage.clear()
  resetPersistedStateForTests()
})
