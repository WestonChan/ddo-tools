import { createMemoryHistory } from '@tanstack/react-router'
import { expect, it, vi } from 'vitest'
import { attachListLanding, listVisitHistory } from './listVisitHistory'

const path = '/site/resources/items'
const current = path + '?q=ring'
const visit = { listVisitId: 'visit' }

it.each([path, current, path + '?q=bow', path + '#items', '/site/resources'])(
  'checks pushes to %s only on marked entries',
  (target) => {
    for (const state of [{}, visit]) {
      const history = createMemoryHistory({ initialEntries: [current] })
      expect(listVisitHistory(history)).toBe(history)
      history.replace(current, state)
      history.push(target)
      expect(history.location.href).toBe(target)
      expect(history.length).toBe(state === visit && [path, current].includes(target) ? 1 : 2)
    }
  },
)

it.each(['push', 'replace'] as const)(
  'resolves the landing before %s except for own writes',
  (method) => {
    const history = listVisitHistory(createMemoryHistory({ initialEntries: [path] }))
    history[method](current)
    expect(history.location.href).toBe(current)
    const item = path + '/ring?q=ring'
    history.replace(item, visit)
    const length = history.length
    const landing = vi.fn(() => ({ href: item }))
    const detach = attachListLanding(history, landing)
    history[method](current)
    expect(history.location.href).toBe(item)
    expect(history.length).toBe(length)
    history[method](current, visit)
    expect(history.location.href).toBe(current)
    detach()
    history[method](path)
    expect(history.location.href).toBe(path)
    expect(landing).toHaveBeenCalledTimes(1)
  },
)
