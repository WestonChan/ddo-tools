import { afterEach, expect, it, vi } from 'vitest'
import { resetPersistedStateForTests } from '../persistedState'
import {
  markCopyAsRunning,
  countClosedPages,
  resumeClosedPage,
  clearClosedPages,
} from './runningMark'

let stopMarking: () => void = () => {}

afterEach(() => {
  stopMarking()
  vi.restoreAllMocks()
})

function showPage(visibilityState: DocumentVisibilityState): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibilityState)
  document.dispatchEvent(new Event('visibilitychange'))
}

const key = 'ddo-browser-copy-is-running'

function nextPageCount(): number {
  resetPersistedStateForTests()
  return countClosedPages()
}

it('counts a legacy running mark and its duplicate, then blocks across reloads', () => {
  sessionStorage.setItem(key, 'true')
  expect(nextPageCount()).toBe(1)
  stopMarking = markCopyAsRunning()
  expect(nextPageCount()).toBe(2)
  expect(nextPageCount()).toBe(2)
  resumeClosedPage()
  showPage('visible')
  expect(nextPageCount()).toBe(2)
})

it('keeps the bound through every sequence of up to six page events', () => {
  const events = ['closed', 'left', 'hidden', 'shown', 'five minutes', 'click', 'reload'] as const
  let visibility: DocumentVisibilityState = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  let checked = 0
  function visit(path: string, depth: number, count: number): void {
    if (depth === 6) return
    const saved = sessionStorage.getItem(key)!
    const previous = visibility
    for (const event of events) {
      visibility = previous
      sessionStorage.setItem(key, saved)
      resetPersistedStateForTests()
      let expected = count
      const isBlocked = count === 2
      if (event === 'click' && isBlocked) {
        resumeClosedPage()
        expected = 1
      } else if (!isBlocked) {
        if (event === 'hidden' || event === 'shown') {
          visibility = event === 'hidden' ? 'hidden' : 'visible'
          document.dispatchEvent(new Event('visibilitychange'))
        }
        if (event === 'five minutes') {
          clearClosedPages()
          expected = 0
        }
        if (event === 'left' || event === 'reload') {
          window.dispatchEvent(new Event('pagehide'))
          expected = 0
        }
        if (event === 'closed') expected = visibility === 'hidden' ? 0 : count + 1
      }
      if (event === 'closed' || event === 'left' || event === 'reload') {
        const actual = nextPageCount()
        if (actual !== expected)
          throw new Error(path + event + ' expected ' + expected + ' got ' + actual)
        visibility = 'visible'
        if (expected < 2) window.dispatchEvent(new Event('pageshow'))
      }
      if (event === 'click' && isBlocked) window.dispatchEvent(new Event('pageshow'))
      checked++
      visit(path + event + ' ', depth + 1, expected)
    }
  }
  stopMarking = markCopyAsRunning()
  visit('', 0, 0)
  expect(checked).toBe(137256)
}, 60000)

it.each<{ name: string; leave: () => void }>([
  { name: 'reloaded or left', leave: () => window.dispatchEvent(new Event('pagehide')) },
  { name: 'closed while it was hidden', leave: () => showPage('hidden') },
  { name: 'closed after its copy had stopped', leave: () => stopMarking() },
])('says nothing of a page that was $name', ({ leave }) => {
  stopMarking = markCopyAsRunning()
  leave()
  expect(nextPageCount()).toBe(0)
})

it('does not mark a page that is hidden when its copy opens, until it is shown', () => {
  showPage('hidden')
  stopMarking = markCopyAsRunning()
  expect(nextPageCount()).toBe(0)
  showPage('visible')
  expect(nextPageCount()).toBe(1)
})

it('marks a page again that the browser kept and brings back', () => {
  stopMarking = markCopyAsRunning()
  window.dispatchEvent(new Event('pagehide'))
  window.dispatchEvent(new Event('pageshow'))
  expect(nextPageCount()).toBe(1)
})

it('does not mark a page again once its copy has stopped', () => {
  stopMarking = markCopyAsRunning()
  stopMarking()
  showPage('visible')
  expect(nextPageCount()).toBe(0)
})
