import { DeclaredFilterChipRow } from '../filters/DeclaredFilterChipRow'
import { FilteredListErrorNotice } from '../filters/FilteredListErrorNotice'
import { locallySearched } from '../filters/filterOptionSources'
import { EMPTY_ITEM_FILTERS, declaredItemFilters } from '../queries/itemList'
import { seedGalleryFilterVocabularies } from './galleryFilters'
import { useLayoutEffect, useRef, useState, type JSX, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { ApiErrorNotice, HoverCardPreview, PageSection } from '../../../components'
import { useSectionScrollSpy } from '../../../hooks'
import { API_HTTP_ERROR, API_NETWORK_ERROR, ApiError, apiDetailPath } from '../../../lib/api'
import { ItemDetailCard, ItemHoverCard } from '../components/detail/ItemDetailCard'
import { SourceDetailCard, SourceHoverCard } from '../components/detail/ResourceHoverCards'
import '../ResourcesView.css'
import './ComponentGalleryView.css'
import { COMPONENT_GALLERY_SECTIONS } from './componentGallerySections'
import { GALLERY_SETS, gallerySlug, galleryItemBySlug, gallerySourceDetail } from './galleryItems'
import { removeGalleryQueries, seedGalleryQueries } from './gallerySeed'
import {
  GALLERY_SECTION_SUBTITLES,
  GALLERY_SPECIMENS,
  type GallerySpecimen,
  type GalleryItemSpecimen,
} from './gallerySpecimens'

const SECTION_IDS = COMPONENT_GALLERY_SECTIONS.map((section) => section.id)

function useSeededGalleryQueries(): void {
  const queryClient = useQueryClient()
  const [seededQueryKeys] = useState(() => seedGalleryQueries(queryClient))
  useLayoutEffect(() => {
    seedGalleryQueries(queryClient)
    return () => removeGalleryQueries(queryClient, seededQueryKeys)
  }, [queryClient, seededQueryKeys])
}

function statusFor(specimen: GalleryItemSpecimen): JSX.Element | string | null {
  const missingItemPath = apiDetailPath('items', gallerySlug('missing'))
  switch (specimen.state) {
    case 'loading':
      return 'Loading item…'
    case 'unavailable':
      return 'Item unavailable'
    case 'item-error':
      return (
        <ApiErrorNotice
          error={new ApiError(API_NETWORK_ERROR, 0, 'Failed to fetch')}
          path={missingItemPath}
          missingResourceName="item"
          onRetry={() => {}}
        />
      )
    case 'set-error':
      return (
        <ApiErrorNotice
          error={new ApiError(API_NETWORK_ERROR, 0, 'Failed to fetch')}
          path={apiDetailPath('sets', gallerySlug('stormforged'))}
          missingResourceName="set"
          onRetry={() => {}}
        />
      )
    default:
      return null
  }
}

function ItemSpecimen({ specimen }: { specimen: GalleryItemSpecimen }): JSX.Element {
  const item =
    specimen.itemSlug === null || specimen.state === 'loading' || specimen.state === 'unavailable'
      ? null
      : galleryItemBySlug(specimen.itemSlug)
  const hasLoadedItem = item !== null && specimen.state !== 'item-error'
  const cardProps = {
    item: hasLoadedItem ? item : null,
    setDetails:
      hasLoadedItem && specimen.state !== 'set-error'
        ? GALLERY_SETS.filter((set) => item.sets.some((itemSet) => itemSet.slug === set.slug))
        : [],
    status: statusFor(specimen),
    matchingBonuses: specimen.matchingBonuses ? [...specimen.matchingBonuses] : [],
    onOpenItem: () => {},
  }
  return (
    <CardSpecimen
      pane={<ItemDetailCard {...cardProps} />}
      hover={<ItemHoverCard {...cardProps} />}
    />
  )
}

function SourceSpecimen({
  specimen,
}: {
  specimen: Extract<GallerySpecimen, { kind: 'source-card' }>
}): JSX.Element {
  const { kind, slug, name } = specimen.source
  const source = gallerySourceDetail(kind, slug, name)
  return (
    <CardSpecimen
      pane={<SourceDetailCard source={source} onOpenItem={() => {}} />}
      hover={<SourceHoverCard source={source} onOpenItem={() => {}} />}
    />
  )
}

function CardSpecimen({ pane, hover }: { pane: ReactNode; hover: ReactNode }): JSX.Element {
  return (
    <div className="component-gallery__pair">
      <figure className="component-gallery__figure">
        <figcaption className="section-label">Detail pane</figcaption>
        <section className="resources-detail-pane">
          <div className="resources-detail-pane-body">
            <div className="resources-detail">{pane}</div>
          </div>
        </section>
      </figure>
      <figure className="component-gallery__figure component-gallery__figure--tooltip">
        <figcaption className="section-label">Tooltip</figcaption>
        <HoverCardPreview>{hover}</HoverCardPreview>
      </figure>
    </div>
  )
}

const GALLERY_FILTER_DECLARATIONS = locallySearched(declaredItemFilters({ canListWeapons: true }))

function FilterSpecimen({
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

export function ComponentGalleryView(): JSX.Element {
  const pageEndRef = useRef<HTMLDivElement | null>(null)
  useSeededGalleryQueries()
  useSectionScrollSpy('/dev/components', SECTION_IDS, pageEndRef)
  return (
    <div className="page">
      <div className="component-gallery">
        <header className="component-gallery__header">
          <h1 className="component-gallery__title">Interface components</h1>
          <p className="component-gallery__note">
            Development only. Cards show the detail pane and tooltip side by side, and filter
            specimens use the Resources controls. Every specimen uses static data; nothing calls the
            API. Add a specimen here whenever a component gains a branch.
          </p>
        </header>
        {COMPONENT_GALLERY_SECTIONS.map((section) => (
          <PageSection
            key={section.id}
            id={section.id}
            title={section.label}
            subtitle={GALLERY_SECTION_SUBTITLES[section.id]}
          >
            <div className="component-gallery__specimens">
              {GALLERY_SPECIMENS.filter((specimen) => specimen.section === section.id).map(
                (specimen) => (
                  <article key={specimen.title} className="component-gallery__specimen">
                    <header className="component-gallery__specimen-header">
                      <h3 className="component-gallery__specimen-title">{specimen.title}</h3>
                      <p className="component-gallery__specimen-branch">{specimen.branch}</p>
                    </header>
                    {specimen.section === 'filters' ? (
                      <FilterSpecimen specimen={specimen} />
                    ) : specimen.section === 'source-cards' ? (
                      <SourceSpecimen specimen={specimen} />
                    ) : (
                      <ItemSpecimen specimen={specimen} />
                    )}
                  </article>
                ),
              )}
            </div>
          </PageSection>
        ))}
      </div>
      <div ref={pageEndRef} aria-hidden />
    </div>
  )
}
