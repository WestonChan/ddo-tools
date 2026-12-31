import { createMemoryHistory } from '@tanstack/react-router'
import { expect, it, vi } from 'vitest'
import { attachListLanding, listAddressWriteState, listVisitHistory } from './listVisitHistory'

const path = '/site/resources/items'
const current = path + '?q=ring'
const visit = { listVisitId: 'visit' }

it('leaves every push alone without an attached rule', () => {
  const history = createMemoryHistory({ initialEntries: [current] })
  expect(listVisitHistory(history)).toBe(history)
  history.replace(current, listAddressWriteState({}, visit.listVisitId))
  history.push(current)
  history.push(path)
  expect(history.length).toBe(3)
})

it.each([true, false])(
  'uses only the rule to decide whether a push is already shown (%s)',
  (isAlreadyShown) => {
    const history = listVisitHistory(createMemoryHistory({ initialEntries: [current] }))
    history.replace(current, listAddressWriteState({}, visit.listVisitId))
    const href = isAlreadyShown ? '/site/resources' : current
    attachListLanding(history, () => ({
      href,
      isAlreadyShown,
      state: { ...visit, __hashScrollIntoViewOptions: false },
    }))
    history.push(path, { __hashScrollIntoViewOptions: true })
    expect(history.location.href).toBe(href)
    expect(history.length).toBe(isAlreadyShown ? 1 : 2)
    expect(history.location.state).toMatchObject({ ...visit, __hashScrollIntoViewOptions: true })
  },
)

it.each(['push', 'replace'] as const)(
  'resolves the landing before %s with copied state',
  (method) => {
    const history = listVisitHistory(createMemoryHistory({ initialEntries: [path] }))
    listVisitHistory(history)
    const item = path + '/ring?q=ring'
    const landing = vi.fn(() => ({ href: item, isAlreadyShown: false }))
    const detach = attachListLanding(history, landing)
    history[method](current)
    expect(history.location.href).toBe(item)
    expect(history.length).toBe(method === 'push' ? 2 : 1)
    history.replace(current, listAddressWriteState({}, visit.listVisitId))
    expect(history.location.href).toBe(current)
    expect(history.location.state).toMatchObject(visit)
    expect(landing).toHaveBeenCalledTimes(1)
    history[method](current, { ...history.location.state })
    expect(history.location.href).toBe(item)
    expect(history.location.state.listVisitId).toBeUndefined()
    detach()
    history[method](path)
    expect(history.location.href).toBe(path)
    expect(landing).toHaveBeenCalledTimes(2)
  },
)
