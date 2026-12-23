import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ApiAugmentSlotType } from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import capturedSockets from '../../queries/fixtures/augment-slot-types-filter-families.json'
import { socketTypesQueryOptions } from '../../queries/itemFilterVocabularies'
import { SocketHoverCard } from './SocketHoverCard'
import { slotName } from './slotName'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const sockets = apiFixture(capturedSockets).augment_slot_types as ApiAugmentSlotType[]
it.each([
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
  expect(screen.getByText('Family').parentElement).toHaveTextContent(socket.family)
  expect(screen.getByText('Items').closest('.detail-value-row')).toHaveTextContent(
    String(socket.item_count),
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
