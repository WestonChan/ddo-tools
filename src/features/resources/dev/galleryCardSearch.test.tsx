import { openEveryFold } from './openEveryFold'
import { type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CardSearch, HoverCardProvider } from '../../../components'
import { searchText } from '../../../lib/searchWords'
import { GalleryQueryClient } from './GalleryQueryClient'
import { REFERENCE_CARDS } from '../components/detail/referenceCards'
import { GALLERY_CARDS } from './galleryReferences'
import { ReferencePaneCard, ReferenceHoverCard } from '../components/detail/ResourceCard'
import { galleryCardEntries } from './gallerySeed'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

function textNodes(root: Element): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text)
  return nodes
}

const cards = [
  ...galleryCardEntries(),
  ...GALLERY_CARDS.map(({ card }) => ({
    kind: card.kind,
    renderPair: () => (
      <>
        <ReferencePaneCard reference={card} />
        <ReferenceHoverCard reference={card} />
      </>
    ),
  })),
]
it('covers every registered resource kind', () => {
  expect(new Set(cards.map(({ kind }) => kind))).toEqual(
    new Set(Object.keys(REFERENCE_CARDS).filter((kind) => kind !== 'hint')),
  )
})
const client = new GalleryQueryClient()
it.each(cards)(
  'marks every printed word in both views of $kind card %#',
  ({ kind, renderPair }) => {
    const pair = renderPair()
    const view = (words: string[]): ReactNode => (
      <QueryClientProvider client={client}>
        <HoverCardProvider>
          <CardSearch value={words}>{pair}</CardSearch>
        </HoverCardProvider>
      </QueryClientProvider>
    )
    const { container, rerender, unmount } = render(view([]))
    expect(container.querySelectorAll('.detail-card'), kind).toHaveLength(2)
    function checkWords(): void {
      const words = searchText(
        textNodes(container)
          .map((node) => node.data)
          .join(' ') + ' Matches your search',
      ).words
      rerender(view(words))
      for (const node of textNodes(container)) {
        if (searchText(node.data).words.length && !node.parentElement?.closest('mark'))
          expect.soft(node.parentElement, `${kind}: ${node.data}`).not.toBeVisible()
      }
    }
    if (container.querySelector('.fold__control')) {
      checkWords()
      rerender(view([]))
      openEveryFold(container)
    }
    const original = container.textContent
    expect(original?.trim().length, kind).toBeGreaterThan(0)
    checkWords()
    expect.soft(container.textContent, kind).toEqual(original)
    unmount()
  },
)
