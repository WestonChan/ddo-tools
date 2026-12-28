import type { JSX } from 'react'
import { ReferenceName } from '../components/detail/ReferenceName'
import type { GalleryReference } from './galleryReferences'

export function GalleryReferenceSpecimen({
  specimen,
}: {
  specimen: GalleryReference
}): JSX.Element {
  return (
    <div className="component-gallery__facts">
      <ReferenceName card={specimen.card} hasInlineText>
        {specimen.name}
      </ReferenceName>
    </div>
  )
}
