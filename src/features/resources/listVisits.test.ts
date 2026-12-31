import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createListWriteSchedule } from './listVisits'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

it('writes the first search immediately, then only the latest every 500 ms', () => {
  const times: number[] = []
  let query = ''
  const write = vi.fn(() => {
    times.push(performance.now())
    return query
  })
  const schedule = createListWriteSchedule(write)
  for (let index = 0; index < 27; index++) {
    query += 'a'
    schedule.request(true)
    if (index === 0) expect(write).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(50)
  }
  vi.runAllTimers()
  expect(times).toEqual([0, 500, 1000, 1500])
  expect(write).toHaveLastReturnedWith(query)
})

it('keeps rapid edits under sixty writes in any thirty seconds and finishes on the last edit', () => {
  const times: number[] = []
  let change = 0
  let written = -1
  const schedule = createListWriteSchedule(() => {
    times.push(performance.now())
    written = change
  })
  for (let index = 0; index < 200; index++) {
    change++
    schedule.request(false)
    vi.advanceTimersByTime(10)
  }
  expect(times[0]).toBe(0)
  expect(times.length).toBeLessThan(60)
  vi.runAllTimers()
  expect(times.at(-1)).toBeGreaterThanOrEqual(30000)
  expect(written).toBe(200)
  for (const start of times)
    expect(times.filter((time) => time >= start && time < start + 30000).length).toBeLessThan(60)
})

it('writes a filter over pending typing immediately and cancels deferred writes on departure', () => {
  const write = vi.fn()
  const schedule = createListWriteSchedule(write)
  schedule.request(true)
  schedule.request(true)
  schedule.request(false)
  expect(write).toHaveBeenCalledTimes(2)
  schedule.request(true)
  schedule.cancel()
  vi.runAllTimers()
  expect(write).toHaveBeenCalledTimes(2)
})

it('writes the first keystroke immediately even after a filter', () => {
  const write = vi.fn()
  const schedule = createListWriteSchedule(write)
  schedule.request(false)
  schedule.request(true)
  expect(write).toHaveBeenCalledTimes(2)
})
