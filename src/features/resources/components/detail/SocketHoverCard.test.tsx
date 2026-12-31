import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { toAugmentSlotType } from '../../queries/items'
import type { ServedAugmentSlotType } from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import capturedSockets from '../../queries/fixtures/augment-slot-types-filter-families.json'
import { socketTypesQueryOptions } from '../../queries/itemFilterVocabularies'
import { SocketHoverCard } from './ResourceCard'
import { slotName } from './slotName'

import { HoverCardProvider } from '../../../../components'
import { sourceDetailQueryOptions } from '../../queries/useItems'
import { gallerySourceDetail } from '../../dev/galleryItems'
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
afterEach(() => {
  vi.useRealTimers()
  cleanup()
  vi.restoreAllMocks()
})

const sockets = (apiFixture(capturedSockets).augment_slot_types as ServedAugmentSlotType[]).map(
  toAugmentSlotType,
)
const familyNames: Record<string, string> = {
  standard: 'Standard',
  dino: 'Isle of Dread',
  lamordia: 'Lamordia',
  upgrade: 'Upgrade',
}
it.each([
  ...Object.keys(familyNames).map((family) => sockets.find((socket) => socket.family === family)!),
  sockets.find((socket) => socket.crafting_system)!,
  sockets.find((socket) => socket.label === 'red')!,
  sockets.find((socket) => socket.item_count === 0)!,
])('shows cached socket facts for $label without fetching', (socket) => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch')
  const client = new QueryClient()
  client.setQueryData(socketTypesQueryOptions().queryKey, sockets)
  render(
    <QueryClientProvider client={client}>
      <SocketHoverCard detailSlug={socket.slug} />
    </QueryClientProvider>,
  )
  expect(screen.getByText('Socket')).toBeVisible()
  expect(screen.getByText(slotName(socket))).toBeVisible()
  expect(screen.getByText('Family').parentElement).toHaveTextContent(familyNames[socket.family])
  expect(screen.getByText('Items').closest('.detail-value-row')).toHaveTextContent(
    socket.item_count.toLocaleString('en-US'),
  )
  if (socket.crafting_system) {
    expect(screen.getByText('Crafting system').parentElement).toHaveTextContent(
      socket.crafting_system.name,
    )
  } else {
    expect(screen.queryByText('Crafting system')).toBeNull()
  }
  expect(fetchSpy).not.toHaveBeenCalled()
})

it('uses sentence case for an unknown socket family', () => {
  const socket = { ...sockets[0], family: 'future' }
  const client = new QueryClient()
  client.setQueryData(socketTypesQueryOptions().queryKey, [socket])
  render(
    <QueryClientProvider client={client}>
      <SocketHoverCard detailSlug={socket.slug} />
    </QueryClientProvider>,
  )
  expect(screen.getByText('Family').parentElement).toHaveTextContent('FamilyFuture')
})

it('opens the socket crafting system by keyboard from the cached facts', () => {
  vi.useFakeTimers()
  const socket = sockets.find((socket) => socket.crafting_system)!
  const system = socket.crafting_system!
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  client.setQueryData(socketTypesQueryOptions().queryKey, sockets)
  client.setQueryData(
    sourceDetailQueryOptions('craftingSystem', system.slug).queryKey,
    gallerySourceDetail('craftingSystem', system.slug, system.name),
  )
  render(
    <QueryClientProvider client={client}>
      <HoverCardProvider>
        <SocketHoverCard detailSlug={socket.slug} />
      </HoverCardProvider>
    </QueryClientProvider>,
  )
  const link = screen.getByRole('button', { name: system.name })
  fireEvent.keyDown(document, { key: 'Tab' })
  act(() => link.focus())
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getByRole('dialog')).toHaveAttribute('data-kind', 'craftingSystem')
  expect(screen.getByRole('dialog').querySelector('.detail-card__name')).toHaveTextContent(
    system.name,
  )
  fireEvent.click(link)
  expect(screen.queryByRole('dialog')).toBeNull()
})
