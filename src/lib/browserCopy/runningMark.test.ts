import { afterEach, expect, it, vi } from 'vitest'
import { resetPersistedStateForTests } from '../persistedState'
import { markCopyAsRunning, takeClosedPageMark } from './runningMark'

let stopMarking: () => void = () => {}

afterEach(() => {
  stopMarking()
  vi.restoreAllMocks()
})

function showPage(visibilityState: DocumentVisibilityState): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibilityState)
  document.dispatchEvent(new Event('visibilitychange'))
}

function wasClosedAsTheNextPageSeesIt(): boolean {
  resetPersistedStateForTests()
  return takeClosedPageMark()
}

it('tells the next page once that the browser closed one whose copy was running', () => {
  expect(takeClosedPageMark()).toBe(false)
  stopMarking = markCopyAsRunning()
  expect(wasClosedAsTheNextPageSeesIt()).toBe(true)
  expect(wasClosedAsTheNextPageSeesIt()).toBe(false)
})

it.each<{ name: string; leave: () => void }>([
  { name: 'reloaded or left', leave: () => window.dispatchEvent(new Event('pagehide')) },
  { name: 'closed while it was hidden', leave: () => showPage('hidden') },
  { name: 'closed after its copy had stopped', leave: () => stopMarking() },
])('says nothing of a page that was $name', ({ leave }) => {
  stopMarking = markCopyAsRunning()
  leave()
  expect(wasClosedAsTheNextPageSeesIt()).toBe(false)
})

it('does not mark a page that is hidden when its copy opens, until it is shown', () => {
  showPage('hidden')
  stopMarking = markCopyAsRunning()
  expect(wasClosedAsTheNextPageSeesIt()).toBe(false)
  showPage('visible')
  expect(wasClosedAsTheNextPageSeesIt()).toBe(true)
})

it('marks a page again that the browser kept and brings back', () => {
  stopMarking = markCopyAsRunning()
  window.dispatchEvent(new Event('pagehide'))
  window.dispatchEvent(new Event('pageshow'))
  expect(wasClosedAsTheNextPageSeesIt()).toBe(true)
})

it('does not mark a page again once its copy has stopped', () => {
  stopMarking = markCopyAsRunning()
  stopMarking()
  showPage('visible')
  expect(wasClosedAsTheNextPageSeesIt()).toBe(false)
})
