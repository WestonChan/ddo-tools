import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { HoverCardProvider } from '../../../../components'
import { apiFixture } from '../../../../test/apiFixture'
import { renderWithRouter } from '../../../../test/renderWithRouter'
import dreadStalker from '../../queries/fixtures/set-dread-stalker.json'
import ethereal from '../../queries/fixtures/set-ethereal.json'
import dreadIslesCurse from '../../queries/fixtures/set-the-legendary-dread-isles-curse.json'
import { SetDetailCard, SetHoverCard } from './ResourceHoverCards'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

for (const [variant, Card] of [
  ['pane', SetDetailCard],
  ['hover', SetHoverCard],
] as const) {
  it.each([ethereal, dreadStalker, dreadIslesCurse])(
    `requests only the hovered augment of $name in the ${variant} card`,
    async (set) => {
      const pieceRequests: string[] = []
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
        const path = new URL(String(request)).pathname
        if (path === `/v1/sets/${set.slug}`) return Response.json(set)
        pieceRequests.push(path)
        return new Promise<Response>(() => {})
      })
      const client = new QueryClient()
      renderWithRouter(
        <QueryClientProvider client={client}>
          <HoverCardProvider>
            <Card setSlug={apiFixture(set).slug} />
          </HoverCardProvider>
        </QueryClientProvider>,
      )
      await screen.findByRole('heading', { name: 'Augments' })
      expect(pieceRequests).toHaveLength(0)

      if (variant === 'hover' && Math.max(set.items.length, set.augments.length) > 5) {
        await userEvent.click(screen.getByRole('button', { name: /\+\d+ more/ }))
        expect(screen.getByRole('button', { name: 'Show less' })).toBeVisible()
        expect(pieceRequests).toHaveLength(0)
      }

      const augment = set.augments.at(-1)!
      const name = screen.getByRole('button', { name: augment.name })
      const row = name.closest('.resources-source-item-row')!
      await userEvent.hover(row)
      await userEvent.click(row)
      expect(pieceRequests).toHaveLength(0)
      await userEvent.hover(name)
      await waitFor(() => expect(pieceRequests).toEqual([`/v1/augments/${augment.slug}`]))
      client.clear()
    },
  )
}
