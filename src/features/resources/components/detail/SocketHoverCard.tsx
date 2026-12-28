import type { JSX } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Slug } from '../../../../lib/api'
import { StructuredDetailCard, detailCardSection } from '../../../../components'
import { socketTypesQueryOptions } from '../../queries/itemFilterVocabularies'
import { ReferenceName } from './ReferenceName'
import { CountsView } from './ResourceCardViews'
import { slotName } from './slotName'

export function SocketHoverCard({ detailSlug }: { detailSlug: Slug }): JSX.Element | null {
  const sockets = useQuery({ ...socketTypesQueryOptions(), enabled: false }).data
  const socket = sockets?.find((socket) => socket.slug === detailSlug)
  if (!socket) return null
  return (
    <StructuredDetailCard
      variant="hover"
      kicker="Socket"
      name={slotName(socket)}
      facts={[
        { label: 'Family', value: socket.family },
        ...(socket.crafting_system
          ? [
              {
                label: 'Crafting system',
                value: (
                  <ReferenceName
                    card={{
                      kind: 'craftingSystem',
                      slug: socket.crafting_system.slug,
                      name: socket.crafting_system.name,
                    }}
                    hasInlineText
                  >
                    {socket.crafting_system.name}
                  </ReferenceName>
                ),
              },
            ]
          : []),
      ]}
      sections={[
        detailCardSection({
          key: 'found-on',
          heading: 'Found on',
          entries: [{ label: 'Items', value: socket.item_count }],
          FullView: CountsView,
        }),
      ]}
    />
  )
}
