import {
  SourceDetailCard,
  SourceHoverCard,
  ReferencePaneCard,
  ReferenceHoverCard,
  ItemDetailCard,
  ItemHoverCard,
  ItemListDetailCard,
  ItemListHoverCard,
  ItemRuleDetailCard,
  ItemRuleHoverCard,
} from '../components/detail/ResourceCard'
import { GalleryReferenceSpecimen } from './GalleryReferenceSpecimen'
import { useRef, useState, type JSX, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import {
  ApiErrorNotice,
  CopyProblemNotice,
  HoverCardPreview,
  HoverCardKeys,
  HoverCardProvider,
  PageSection,
} from '../../../components'
import { useSectionScrollSpy } from '../../../hooks'
import { API_NETWORK_ERROR, ApiError, apiDetailPath } from '../../../lib/api'

import { useSocketPreview } from '../hooks/useSocketPreview'

import { itemDefinitionStatus } from '../components/detail/itemDefinitionStatus'
import '../ResourcesView.css'
import './ComponentGalleryView.css'
import {
  COMPONENT_GALLERY_SECTIONS,
  type ComponentGallerySection,
} from './componentGallerySections'
import { gallerySlug, galleryItemBySlug, gallerySourceDetail } from './galleryItems'
import { GalleryQueryClient } from './GalleryQueryClient'
import { GalleryFactsSpecimen } from './GalleryFactsSpecimen'
import { GalleryFoldSpecimen } from './GalleryFoldSpecimen'
import { GalleryScrolledCard } from './GalleryScrolledCard'
import { GalleryFilterSpecimen } from './GalleryFilterSpecimen'
import {
  GALLERY_SECTION_SUBTITLES,
  GALLERY_SPECIMENS,
  type GallerySpecimen,
  type GalleryItemSpecimen,
} from './gallerySpecimens'

const SECTION_IDS = COMPONENT_GALLERY_SECTIONS.map((section) => section.id)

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
    default:
      return null
  }
}

export function ItemSpecimen({ specimen }: { specimen: GalleryItemSpecimen }): JSX.Element {
  const socketPreview = useSocketPreview(specimen.socketPicks)
  const item =
    specimen.itemSlug === null || specimen.state === 'loading' || specimen.state === 'unavailable'
      ? null
      : galleryItemBySlug(specimen.itemSlug)
  const hasLoadedItem = item !== null && specimen.state !== 'item-error'
  const cardProps = {
    item: hasLoadedItem ? item : null,
    status: statusFor(specimen),
    itemMatch: specimen.itemMatch,
    matchParameters: specimen.matchParameters,
    socketPicks: { kind: 'readonly' as const, picks: socketPreview.picks },
    onOpenItem: () => {},
  }
  return (
    <CardSpecimen
      pane={
        <ItemDetailCard
          {...cardProps}
          socketPicks={specimen.section === 'augments' ? socketPreview : cardProps.socketPicks}
        />
      }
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

function ItemDefinitionStatusSpecimen({
  specimen,
}: {
  specimen: Extract<GallerySpecimen, { kind: 'item-definition-status' }>
}): JSX.Element {
  const vendor = galleryItemBySlug(gallerySlug('vendor-and-crafted')).sourcesBeyondQuests.find(
    (source) => source.kind === 'vendor',
  )!
  const owner = gallerySourceDetail('vendor', vendor.slug!, vendor.name)
  const name = specimen.target === 'itemList' ? owner.itemLists[0].name : owner.itemRules[0].name
  const status = itemDefinitionStatus(
    specimen.target,
    specimen.state === 'failed'
      ? {
          state: specimen.state,
          error: new ApiError(API_NETWORK_ERROR, 0, 'Failed to fetch'),
          path: apiDetailPath('vendors', owner.slug),
          onRetry: () => {},
        }
      : { state: specimen.state },
  )
  return specimen.target === 'itemList' ? (
    <CardSpecimen
      pane={<ItemListDetailCard list={null} name={name} status={status} />}
      hover={<ItemListHoverCard list={null} name={name} status={status} />}
    />
  ) : (
    <CardSpecimen
      pane={<ItemRuleDetailCard rule={null} name={name} status={status} />}
      hover={<ItemRuleHoverCard rule={null} name={name} status={status} />}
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

export function GallerySections({
  sections,
}: {
  sections: readonly ComponentGallerySection[]
}): JSX.Element {
  const [queryClient] = useState(() => new GalleryQueryClient())
  return (
    <QueryClientProvider client={queryClient}>
      <HoverCardProvider>
        {sections.map((section) => (
          <PageSection
            key={section.id}
            id={section.id}
            title={section.label}
            subtitle={GALLERY_SECTION_SUBTITLES[section.id]}
          >
            <div className="component-gallery__specimens">
              {GALLERY_SPECIMENS.filter((specimen) => specimen.section === section.id).map(
                (specimen) => (
                  <article
                    key={specimen.title}
                    className="component-gallery__specimen"
                    data-card-kind={specimen.section === 'cards' ? specimen.card.kind : undefined}
                  >
                    <header className="component-gallery__specimen-header">
                      <h3 className="component-gallery__specimen-title">{specimen.title}</h3>
                      <p className="component-gallery__specimen-branch">{specimen.branch}</p>
                    </header>
                    {specimen.section === 'filters' ? (
                      <GalleryFilterSpecimen specimen={specimen} />
                    ) : specimen.section === 'facts' ? (
                      <GalleryFactsSpecimen specimen={specimen} />
                    ) : 'kind' in specimen && specimen.kind === 'card-keys' ? (
                      <div className="component-gallery__facts">
                        <HoverCardKeys isPinned={false} />
                        <HoverCardKeys isPinned hasWikiPage />
                        <HoverCardKeys isPinned />
                      </div>
                    ) : 'kind' in specimen && specimen.kind === 'fold' ? (
                      <GalleryFoldSpecimen fold={specimen.fold} isScrolled={specimen.isScrolled} />
                    ) : 'kind' in specimen && specimen.kind === 'scrolled-enchantments' ? (
                      <div className="component-gallery__pair">
                        <figure className="component-gallery__figure component-gallery__figure--tooltip">
                          <figcaption className="section-label">Tooltip</figcaption>
                          <GalleryScrolledCard lineSelector=".resources-effect-ledger .fold__control">
                            <ItemHoverCard item={galleryItemBySlug(specimen.scrolledItemSlug)} />
                          </GalleryScrolledCard>
                        </figure>
                      </div>
                    ) : specimen.section === 'cards' ? (
                      <CardSpecimen
                        pane={<ReferencePaneCard reference={specimen.card} />}
                        hover={<ReferenceHoverCard reference={specimen.card} />}
                      />
                    ) : specimen.section === 'references' ? (
                      <GalleryReferenceSpecimen specimen={specimen} />
                    ) : specimen.section === 'source-cards' ? (
                      <SourceSpecimen specimen={specimen} />
                    ) : 'kind' in specimen && specimen.kind === 'copy-problem' ? (
                      <CopyProblemNotice
                        problem={specimen.problem}
                        wasReported={specimen.wasReported}
                        restart={() => {}}
                      />
                    ) : 'kind' in specimen ? (
                      <ItemDefinitionStatusSpecimen specimen={specimen} />
                    ) : (
                      <ItemSpecimen specimen={specimen} />
                    )}
                  </article>
                ),
              )}
            </div>
          </PageSection>
        ))}
      </HoverCardProvider>
    </QueryClientProvider>
  )
}

export function ComponentGalleryView(): JSX.Element {
  const pageEndRef = useRef<HTMLDivElement | null>(null)
  useSectionScrollSpy('/dev/components', SECTION_IDS, pageEndRef)
  return (
    <div className="page">
      <div className="component-gallery">
        <header className="component-gallery__header">
          <h1 className="component-gallery__title">Interface components</h1>
          <p className="component-gallery__note">
            Development only. Cards show the detail pane and tooltip side by side, filter specimens
            use the Resources controls, separated facts stand in frames of fixed widths, and folds
            stand closed, open and scrolled. Every specimen uses static data; nothing calls the API.
            Add a specimen here whenever a component gains a branch.
          </p>
        </header>
        <GallerySections sections={COMPONENT_GALLERY_SECTIONS} />
      </div>
      <div ref={pageEndRef} aria-hidden />
    </div>
  )
}
