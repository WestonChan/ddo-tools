import type { JSX } from 'react'
import { ReferenceName } from '../components/detail/ReferenceName'
import { LinkedPieceRow } from '../components/detail/ResourceHoverCards'
import type { GalleryReference } from './galleryReferences'

export function GalleryReferenceSpecimen({
  specimen,
}: {
  specimen: GalleryReference
}): JSX.Element {
  return (
    <div className="resources-hover-rows resources-linked-items">
      <LinkedPieceRow>
        <ReferenceName card={specimen.card} hasInlineText>
          {specimen.name}
        </ReferenceName>
      </LinkedPieceRow>
    </div>
  )
}
