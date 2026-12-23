import type { JSX } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Slug } from '../../../../lib/api'
import { StructuredDetailCard, detailCardSection } from '../../../../components'
import { socketTypesQueryOptions } from '../../queries/itemFilterVocabularies'
import { CountsView } from './ResourceCardViews'
import { titleCasedSlotLabel } from './titleCasedSlotLabel'

export function SocketHoverCard({ detailSlug }: { detailSlug: Slug }): JSX.Element | null {
  const sockets = useQuery({ ...socketTypesQueryOptions(), enabled: false }).data
  const socket = sockets?.find((socket) => socket.slug === detailSlug)
  if (!socket) return null
  return (
    <StructuredDetailCard
      variant="hover"
      kicker="Socket"
      name={titleCasedSlotLabel(socket.label)}
      facts={[
        { label: 'Family', value: socket.family },
        ...(socket.crafting_system
          ? [{ label: 'Crafting system', value: socket.crafting_system.name }]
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
