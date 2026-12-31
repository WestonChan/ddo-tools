import type { JSX } from 'react'
import { ReferenceName } from '../components/detail/ReferenceName'
import { CardListRow } from '../components/detail/CardListRow'
import type { GalleryReference } from './galleryReferences'

export function GalleryReferenceSpecimen({
  specimen,
}: {
  specimen: GalleryReference
}): JSX.Element {
  return (
    <div className="resources-hover-rows resources-linked-items">
      <CardListRow>
        <ReferenceName card={specimen.card} hasInlineText>
          {specimen.name}
        </ReferenceName>
      </CardListRow>
    </div>
  )
}
