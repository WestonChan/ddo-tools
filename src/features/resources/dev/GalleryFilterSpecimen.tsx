import { useState, type JSX } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { API_HTTP_ERROR, ApiError } from '../../../lib/api'
import { DeclaredFilterChipRow } from '../filters/DeclaredFilterChipRow'
import { FilteredListErrorNotice } from '../filters/FilteredListErrorNotice'
import { locallySearched } from '../filters/filterOptionSources'
import { EMPTY_ITEM_FILTERS, declaredItemFilters } from '../queries/itemList'
import { seedGalleryFilterVocabularies } from './galleryFilters'
import type { GallerySpecimen } from './gallerySpecimens'

const GALLERY_FILTER_DECLARATIONS = locallySearched(declaredItemFilters({ canListWeapons: true }))

export function GalleryFilterSpecimen({
  specimen,
}: {
  specimen: Extract<GallerySpecimen, { kind: 'item-filters' }>
}): JSX.Element {
  const [filters, setFilters] = useState(specimen.filters)
  const responseErrorText = specimen.rejectedValue
    ? `unknown ${specimen.rejectedValue.parameter} ${JSON.stringify(specimen.rejectedValue.value)}`
    : null
  const rejectedValueError =
    responseErrorText === null
      ? null
      : new ApiError(API_HTTP_ERROR, 400, responseErrorText, { responseErrorText })
  const [queryClient] = useState(() => {
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
    seedGalleryFilterVocabularies(client)
    return client
  })
  return (
    <QueryClientProvider client={queryClient}>
      <DeclaredFilterChipRow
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
    </QueryClientProvider>
  )
}
