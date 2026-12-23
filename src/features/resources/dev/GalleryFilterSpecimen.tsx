import { useState, type JSX } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { API_HTTP_ERROR, ApiError } from '../../../lib/api'
import { DeclaredFilterChipRow } from '../filters/DeclaredFilterChipRow'
import { FilteredListErrorNotice } from '../filters/FilteredListErrorNotice'
import { locallySearched } from '../filters/filterOptionSources'
import { EMPTY_ITEM_FILTERS, declaredItemFilters } from '../queries/itemList'
import { useFilterOptionCards } from '../components/filterOptionCards'
import { GalleryQueryClient } from './GalleryQueryClient'
import type { GallerySpecimen } from './gallerySpecimens'

const GALLERY_FILTER_DECLARATIONS = locallySearched(declaredItemFilters({ canListWeapons: true }))

interface GalleryFilterSpecimenProps {
  specimen: Extract<GallerySpecimen, { kind: 'item-filters' }>
}

export function GalleryFilterSpecimen(props: GalleryFilterSpecimenProps): JSX.Element {
  const [queryClient] = useState(() => new GalleryQueryClient())
  return (
    <QueryClientProvider client={queryClient}>
      <GalleryFilterContents {...props} />
    </QueryClientProvider>
  )
}

function GalleryFilterContents({ specimen }: GalleryFilterSpecimenProps): JSX.Element {
  const filterOptionCards = useFilterOptionCards(GALLERY_FILTER_DECLARATIONS)
  const [filters, setFilters] = useState(specimen.filters)
  const responseErrorText = specimen.rejectedValue
    ? `unknown ${specimen.rejectedValue.parameter} ${JSON.stringify(specimen.rejectedValue.value)}`
    : null
  const rejectedValueError =
    responseErrorText === null
      ? null
      : new ApiError(API_HTTP_ERROR, 400, responseErrorText, { responseErrorText })
  return (
    <>
      <DeclaredFilterChipRow
        {...filterOptionCards}
        declarations={GALLERY_FILTER_DECLARATIONS}
        values={filters}
        onChange={setFilters}
        onClearAll={() => setFilters(EMPTY_ITEM_FILTERS)}
      />
      <FilteredListErrorNotice
        error={rejectedValueError}
        declarations={GALLERY_FILTER_DECLARATIONS}
        values={filters}
        onChange={setFilters}
      >
        {null}
      </FilteredListErrorNotice>
    </>
  )
}
