import { SearchText } from '../SearchText'
import { CardSearch, SearchWords } from '../cardSearch'
import { useContext, useState, type JSX, type ReactNode } from 'react'
import { Fold, foldedCountLabel } from '../Fold'
import { FoldArrow } from '../FoldArrow'
import { wikiLinkUrl } from '../../lib/wiki/pageLinks'
import { useHoverCardWikiPage } from '../HoverCard'
import { WikiLinkIcon } from '../WikiLinkIcon'
import type {
  DetailCardDefinition,
  DetailCardVariant,
  DetailCardWikiLink,
  DetailCardSectionContent,
} from './DetailCardSections'
import { DETAIL_LINE_PROPERTIES } from './detailLines'
import './DetailCard.css'

function DetailCard({
  header,
  children,
  variant = 'pane',
}: {
  header: ReactNode
  children: ReactNode
  variant?: 'pane' | 'hover'
}): JSX.Element {
  return (
    <article className={`detail-card detail-card--${variant}`} style={DETAIL_LINE_PROPERTIES}>
      {header}
      <div className="detail-card__body">{children}</div>
    </article>
  )
}

export function StructuredDetailCard({
  search,
  variant,
  kicker,
  name,
  wikiLink,
  titleId,
  badges,
  facts,
  sections,
  paneActions,
  paneFooter,
  cardFooter,
}: DetailCardDefinition & { variant: DetailCardVariant }): JSX.Element {
  const visibleFacts = facts.filter(
    ({ value }) => value != null && (typeof value !== 'string' || value.trim() !== ''),
  )
  const inherited = useContext(CardSearch)
  const paneWikiLink = { pane: wikiLink, hover: undefined }[variant]
  const hoverWikiLink = { pane: undefined, hover: wikiLink }[variant]
  useHoverCardWikiPage(wikiLinkUrl(hoverWikiLink?.href, hoverWikiLink?.pageName))
  const actions = { pane: paneActions, hover: null }[variant]
  const footer = { pane: paneFooter, hover: null }[variant]
  return (
    <CardSearch value={[]}>
      <SearchWords value={search?.words ?? inherited}>
        <DetailCard
          variant={variant}
          header={
            <DetailCardHeader
              kicker={kicker}
              name={name}
              wikiLink={paneWikiLink}
              titleId={{ pane: titleId, hover: undefined }[variant]}
              badges={badges}
              actions={actions}
              facts={
                visibleFacts.length > 0 &&
                visibleFacts.map((fact) => (
                  <DetailFact key={fact.label} label={fact.label}>
                    {fact.value}
                  </DetailFact>
                ))
              }
            />
          }
        >
          {sections
            .filter((section) => section.entries.length > 0)
            .map((section) => (
              <DetailCardSection key={section.key} section={section} variant={variant} />
            ))}
          {cardFooter}
          {footer}
        </DetailCard>
      </SearchWords>
    </CardSearch>
  )
}

function DetailCardHeader({
  kicker,
  name,
  wikiLink,
  titleId,
  badges,
  actions,
  facts,
}: {
  kicker: ReactNode
  name: ReactNode
  wikiLink?: DetailCardWikiLink
  titleId?: string
  badges?: ReactNode
  actions?: ReactNode
  facts?: ReactNode
}): JSX.Element {
  return (
    <header className="detail-card__header">
      <div className="detail-card__header-top">
        <div className="detail-card__title-block">
          <div className="detail-card__kicker-row">
            <span data-card-piece="kind" className="section-label">
              <SearchText text={kicker} />
            </span>
          </div>
          <div className="detail-card__name-row">
            <h2
              id={titleId}
              tabIndex={titleId ? -1 : undefined}
              data-card-piece="name"
              className="detail-card__name"
            >
              <SearchText text={name} />
            </h2>
            {wikiLink && (
              <WikiLinkIcon
                href={wikiLink.href ?? undefined}
                pageName={wikiLink.pageName}
                icon="external"
                hintText="Open on ddowiki"
              />
            )}
            {badges}
          </div>
        </div>
        {actions && (
          <div data-card-piece="pane-actions" className="detail-card__actions">
            {actions}
          </div>
        )}
      </div>
      {facts && <div className="detail-card__facts">{facts}</div>}
    </header>
  )
}

function DetailFact({ label, children }: { label: string; children?: ReactNode }): JSX.Element {
  return (
    <div className="detail-card__fact">
      <span data-card-piece="fact-label" className="section-label">
        <SearchText text={label} />
      </span>
      <div data-card-piece="fact-value">
        {typeof children === 'number' ? (
          <span className="num">
            <SearchText text={children.toLocaleString('en-US')} />
          </span>
        ) : (
          <SearchText text={children} />
        )}
      </div>
    </div>
  )
}

function DetailCardSection({
  section,
  variant,
}: {
  section: DetailCardSectionContent
  variant: DetailCardVariant
}): JSX.Element {
  const { key, heading, foldSummary, entries } = section
  const View = { pane: section.FullView, hover: section.BriefView ?? section.FullView }[variant]
  if (foldSummary)
    return (
      <SectionFoldedByHeading sectionKey={key} heading={heading} foldSummary={foldSummary}>
        <View entries={entries} />
      </SectionFoldedByHeading>
    )
  const entryLimit = { pane: undefined, hover: section.briefEntryLimit }[variant]
  const firstEntries = entryLimit === undefined ? entries : entries.slice(0, entryLimit)
  const restEntries = entries.slice(firstEntries.length)
  return (
    <Fold
      element={heading ? 'section' : 'div'}
      className="detail-card__section"
      data-section-key={key}
      closedLabel={foldedCountLabel(restEntries.length)}
      first={
        <>
          {heading && (
            <h3 data-card-piece="section-heading" className="section-label">
              <SearchText text={heading} />
            </h3>
          )}
          <div>
            <View entries={firstEntries} />
          </div>
        </>
      }
      rest={
        restEntries.length > 0 && (
          <div>
            <View entries={restEntries} />
          </div>
        )
      }
    />
  )
}

function SectionFoldedByHeading({
  sectionKey,
  heading,
  foldSummary,
  children,
}: {
  sectionKey: string
  heading: string
  foldSummary: NonNullable<DetailCardSectionContent['foldSummary']>
  children: ReactNode
}): JSX.Element {
  const [isExpanded, setIsExpanded] = useState(true)
  return (
    <section className="detail-card__section" data-section-key={sectionKey}>
      <h3 data-card-piece="section-heading" className="section-label">
        <button
          type="button"
          className="detail-card__section-toggle focus-ring-row focus-ring-proxy"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((wasExpanded) => !wasExpanded)}
        >
          <span>
            <SearchText text={heading} />
          </span>{' '}
          <span data-card-piece="control-count" className="detail-card__section-summary">
            <SearchText text={isExpanded ? foldSummary.open : foldSummary.closed} />
            <FoldArrow isExpanded={isExpanded} />
          </span>
        </button>
      </h3>
      {isExpanded && <div>{children}</div>}
    </section>
  )
}
