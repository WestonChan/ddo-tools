import type { JSX } from 'react'
import { useSocketPreview } from '../../hooks/useSocketPreview'
import { ItemDetailCard, type ItemDetailCardProps } from './ItemDetailCard'

export function ItemPreviewCard(props: Omit<ItemDetailCardProps, 'socketPicks'>): JSX.Element {
  const socketPicks = useSocketPreview()
  return <ItemDetailCard {...props} socketPicks={socketPicks} />
}
