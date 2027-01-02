import { afterEach, expect, it, vi } from 'vitest'
import { fetchApiJson, startAnswerSource } from '../api'
import { StandInCopyWorker } from '../../test/standInCopyWorker'
import { CopyQueryClient } from './CopyQueryClient'
import { chooseCopySource, restartCopy } from './copySource'
import { currentAnswerer, reportAnswerer } from './copyReport'
import { markCopyAsRunning } from './runningMark'

vi.mock('./storedCopy', () => ({ forgetRefusedDownloads: vi.fn() }))

afterEach(() => {
  vi.unstubAllGlobals()
  reportAnswerer({ kind: 'chosen-api' })
})

function startedWorkers(): StandInCopyWorker[] {
  const workers: StandInCopyWorker[] = []
  vi.stubGlobal(
    'Worker',
    class extends StandInCopyWorker {
      constructor() {
        super()
        workers.push(this)
      }
    },
  )
  vi.stubGlobal('caches', {})
  vi.stubGlobal('navigator', { locks: {} })
  return workers
}

it('keeps the mark through reconnect and joins ten clicks to one worker', async () => {
  const workers = startedWorkers()
  const stop = markCopyAsRunning()
  const client = new CopyQueryClient()
  const reset = vi.spyOn(client, 'resetQueries')
  const unsubscribe = chooseCopySource(client)
  expect(currentAnswerer().kind).toBe('opening-copy')
  await startAnswerSource()
  expect(currentAnswerer()).toMatchObject({ problem: 'page-was-closed' })
  window.dispatchEvent(new Event('online'))
  await startAnswerSource()
  expect(workers).toHaveLength(0)
  for (let click = 0; click < 10; click++) restartCopy()
  await vi.waitFor(() => expect(workers).toHaveLength(1))
  expect(reset).toHaveBeenCalledOnce()
  workers[0].tellPage({ kind: 'opened', version: { apiCommit: 'first', builtAt: 'today' } })
  await startAnswerSource()
  expect(currentAnswerer().kind).toBe('copy')
  unsubscribe()
  stop()
})

it('resets before rejecting pending questions only on the first loss, even across a click', async () => {
  const workers = startedWorkers()
  const client = new CopyQueryClient()
  const reset = vi.spyOn(client, 'resetQueries')
  const unsubscribe = chooseCopySource(client)
  const open = async (index: number): Promise<void> => {
    void startAnswerSource()
    await vi.waitFor(() => expect(workers).toHaveLength(index + 1))
    workers[index].tellPage({
      kind: 'opened',
      version: { apiCommit: String(index), builtAt: 'today' },
    })
    await startAnswerSource()
  }
  await open(0)
  const unanswered = [fetchApiJson('/v1/items'), fetchApiJson('/v1/feats')]
  await vi.waitFor(() => expect(workers[0].questions).toHaveLength(1))
  workers[0].stop('first loss')
  const settled = Promise.allSettled(unanswered)
  expect(workers[0].isTerminated).toBe(true)
  expect(reset).toHaveBeenCalledOnce()
  expect(currentAnswerer().kind).toBe('opening-copy')
  expect((await settled).map((answer) => answer.status)).toEqual(['rejected', 'rejected'])
  await open(1)
  workers[1].stop('second loss')
  expect(currentAnswerer()).toMatchObject({ kind: 'no-copy', problem: 'worker-stopped' })
  expect(reset).toHaveBeenCalledOnce()
  restartCopy()
  await open(2)
  workers[2].stop('third loss')
  expect(currentAnswerer().kind).toBe('no-copy')
  expect(reset).toHaveBeenCalledTimes(2)
  unsubscribe()
})
