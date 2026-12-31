import { useQuery } from '@tanstack/react-query'
import type { Slug } from '../../../../lib/api'
import type { ResourceDefinition } from './ResourceCard'
import { socketTypesQueryOptions } from '../../queries/itemFilterVocabularies'
import { slotName } from './slotName'

export function useSocketDefinition(detailSlug: Slug): ResourceDefinition | null {
  const sockets = useQuery({ ...socketTypesQueryOptions(), enabled: false }).data
  const socket = sockets?.find((socket) => socket.slug === detailSlug)
  if (!socket) return null
  return {
    kind: 'socket',
    name: slotName(socket),
    facts: {
      family: socket.family,
      ...(socket.crafting_system
        ? {
            craftingSystem: [
              {
                kind: 'craftingSystem' as const,
                slug: socket.crafting_system.slug,
                name: socket.crafting_system.name,
              },
            ],
          }
        : {}),
    },
    sections: { 'found-on': [{ label: 'Items', value: socket.item_count }] },
  }
}
