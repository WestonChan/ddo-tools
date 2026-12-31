import type { JSX } from 'react'
import { CardListRow } from '../components/detail/CardListRow'
import type { GalleryReference } from './galleryReferences'

export function GalleryReferenceSpecimen({
  specimen,
}: {
  specimen: GalleryReference
}): JSX.Element {
  return (
    <div className="resources-hover-rows resources-linked-items">
      <CardListRow name={specimen.name} card={specimen.card} />
    </div>
  )
}
