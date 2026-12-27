import { type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CardSearch, HoverCardProvider } from '../../../components'
import { searchText } from '../../../lib/searchWords'
import { GalleryQueryClient } from './GalleryQueryClient'
import { galleryCardEntries } from './gallerySeed'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

function textNodes(root: Element): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text)
  return nodes
}

it('marks every printed word on both views of every gallery card kind', () => {
  const client = new GalleryQueryClient()
  const cards = new Map<string, ReactNode>()
  for (const { kind, renderPair } of galleryCardEntries()) {
    if (!cards.has(kind)) cards.set(kind, renderPair())
  }
  expect(cards.size).toBeGreaterThan(0)
  for (const [kind, pair] of cards) {
    const view = (words: string[]): ReactNode => (
      <QueryClientProvider client={client}>
        <HoverCardProvider>
          <CardSearch value={words}>{pair}</CardSearch>
        </HoverCardProvider>
      </QueryClientProvider>
    )
    const { container, rerender, unmount } = render(view([]))
    const original = container.textContent
    const words = searchText(
      textNodes(container)
        .map((node) => node.data)
        .join(' '),
    ).words
    expect(words.length, kind).toBeGreaterThan(0)
    expect(container.querySelectorAll('.detail-card'), kind).toHaveLength(2)
    rerender(view(words))
    expect.soft(container.textContent, kind).toEqual(original)
    for (const node of textNodes(container)) {
      if (searchText(node.data).words.length && !node.parentElement?.closest('mark'))
        expect.soft(node.parentElement, `${kind}: ${node.data}`).not.toBeVisible()
    }
    unmount()
  }
})
