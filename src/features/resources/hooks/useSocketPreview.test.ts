import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { apiFixture } from '../../../test/apiFixture'
import type { ApiItemDetail, ApiAugment } from '../../../lib/api'
import { toItem, toAugmentSummary } from '../queries/items'
import untoldResponse from '../queries/fixtures/item-untold-crack-in-the-sky.json'
import collectiveResponse from '../queries/fixtures/item-legendary-collective-sight.json'
import augmentResponse from '../queries/fixtures/augments-page-blue-defense.json'
import { useSocketPreview } from './useSocketPreview'

it('keeps preview picks in its input and clears descendants without clearing other sockets', () => {
  const item = toItem(apiFixture(untoldResponse) as ApiItemDetail)
  const socket = item.augmentSlots.find((socket) =>
    socket.options.some((option) => option.grantedSockets.length),
  )!
  const position = socket.options.findIndex((option) => option.grantedSockets.length)
  const key = `socket-${socket.sortOrder}`
  const grantKey = `${key}/grant-0`
  const option = socket.options[position]
  const otherSocket = item.augmentSlots.find(
    (candidate) => candidate.sortOrder !== socket.sortOrder && candidate.options.length,
  )!
  const otherKey = `socket-${otherSocket.sortOrder}`
  const augment = toAugmentSummary(apiFixture(augmentResponse.augments[0]) as ApiAugment)
  const { result } = renderHook(useSocketPreview)
  expect(result.current.kind).toBe('preview')
  expect(result.current.picks.size).toBe(0)
  act(() => result.current.choose(key, { kind: 'option', position, option, recipePosition: 0 }))
  expect(result.current.picks.get(key)).toEqual({
    kind: 'option',
    position,
    option,
    recipePosition: 0,
  })
  act(() => {
    result.current.choose(grantKey, { kind: 'augment', augment, recipePosition: 0 })
    result.current.choose(otherKey, {
      kind: 'option',
      position: 0,
      option: otherSocket.options[0],
      recipePosition: 0,
    })
  })
  expect(result.current.picks.size).toBe(3)
  act(() => result.current.clear(key))
  expect([...result.current.picks.keys()]).toEqual([otherKey])
  act(() => result.current.clear('missing'))
  expect(result.current.picks.size).toBe(1)
  act(() => result.current.clearAll())
  expect(result.current.picks.size).toBe(0)
})

it('resets the recipe position when another option is chosen', () => {
  const item = toItem(apiFixture(collectiveResponse) as ApiItemDetail)
  const socket = item.augmentSlots.find((socket) => socket.options.length > 1)!
  const key = `socket-${socket.sortOrder}`
  const { result } = renderHook(useSocketPreview)
  for (const [position, option] of socket.options.slice(0, 2).entries()) {
    expect(option.recipes.length).toBeGreaterThan(1)
    act(() => result.current.choose(key, { kind: 'option', position, option, recipePosition: 1 }))
    expect(result.current.picks.get(key)).toEqual({
      kind: 'option',
      position,
      option,
      recipePosition: 0,
    })
  }
})
