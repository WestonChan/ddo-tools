import { afterEach, expect, it, vi } from 'vitest'
import { startAnswerSource } from '../api'
import { StandInCopyWorker } from '../../test/standInCopyWorker'
import { CopyQueryClient } from './CopyQueryClient'
import { chooseCopySource, restartCopy } from './copySource'
import { currentAnswerer, reportAnswerer } from './copyReport'
import { markCopyAsRunning } from './runningMark'

afterEach(() => {
  vi.unstubAllGlobals()
  reportAnswerer({ kind: 'chosen-api' })
})

it('keeps the mark through reconnect and joins ten clicks to one worker', async () => {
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
  await vi.dynamicImportSettled()
  expect(workers).toHaveLength(1)
  expect(reset).toHaveBeenCalledOnce()
  workers[0].tellPage({ kind: 'opened', version: { apiCommit: 'first', builtAt: 'today' } })
  await startAnswerSource()
  expect(currentAnswerer().kind).toBe('copy')
  workers[0].stop('finished')
  unsubscribe()
  stop()
})
