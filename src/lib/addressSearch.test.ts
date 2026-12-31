import { createMemoryHistory } from '@tanstack/react-router'
import { expect, it } from 'vitest'
import { createAppRouter } from '../router'

it.each(['/settings', '/resources/items/example'])(
  'preserves repeated and literal text at %s',
  async (path) => {
    const search = '?pack=A&pack=B&x=007'
    const router = createAppRouter(createMemoryHistory({ initialEntries: [path + search] }))
    await router.load()
    expect(router.state.location.searchStr).toBe(search)
    expect(router.state.location.search).toEqual({ pack: ['A', 'B'], x: ['007'] })
    const punctuation = { pack: ["A&B's", 'C:+%'], q: ['false'] }
    const address = router.buildLocation({ to: path, search: punctuation })
    expect(router.options.parseSearch!(address.searchStr)).toEqual(punctuation)
  },
)
