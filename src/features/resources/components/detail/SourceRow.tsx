import { countLabel } from './countLabel'
import type { JSX, ReactNode } from 'react'
import {
  SearchText,
  CostLineList,
  useSearchWords,
  Fold,
  WikiLinkIcon,
} from '../../../../components'

import { hasMatchingCost, type ResourceCostLine } from './resourceCostLines'

import { CardLevel } from './CardLevel'
import { DetailHintMark } from './DetailHintMark'
import { ReferenceName } from './ReferenceName'
import type { NameCard } from './cardReferences'
import type { ItemSourceEntry } from './ItemDetailCard'
function SourceLevel({
  level,
  epicLevel,
}: Pick<ItemSourceEntry, 'level' | 'epicLevel'>): JSX.Element {
  const className = 'resources-item-source-level'
  const label = <CardLevel level={level} epicLevel={epicLevel} />
  return level !== null && epicLevel !== null ? (
    <DetailHintMark className={className} text={`Heroic ${level}, epic ${epicLevel}`}>
      {label}
    </DetailHintMark>
  ) : (
    <span className={className}>{label}</span>
  )
}

export function SourceRow({
  sourceKey,
  name,
  card,
  wikiPageName,
  wikiUrl,
  level = null,
  epicLevel = null,
  details,
  breadcrumb,
  costLines,
  noRecipeReason,
}: {
  sourceKey?: string
  name: string
  card: NameCard
  wikiPageName?: string
  wikiUrl?: string | null
  level?: number | null
  epicLevel?: number | null
  details?: ReactNode
  breadcrumb?: ReactNode
  costLines: readonly ResourceCostLine[]
  noRecipeReason?: string | null
}): JSX.Element {
  const words = useSearchWords()
  const hasCostFold = costLines.length > 2
  return (
    <Fold
      element="li"
      className="resources-item-source-row"
      closedLabel={
        hasCostFold
          ? hasMatchingCost(costLines, words)
            ? `Show, Matches your search`
            : 'Show'
          : null
      }
      besideControl={countLabel(costLines.length, 'ingredient')}
      first={
        <>
          <div className="resources-item-source-head">
            <div className="resources-item-source-name">
              <span
                data-source-key={sourceKey}
                className="resources-item-source-title focus-ring-proxy focus-ring-proxy--container"
              >
                <ReferenceName card={card} hasInlineText={false}>
                  {name}
                </ReferenceName>
              </span>
              {wikiPageName && (
                <WikiLinkIcon
                  href={wikiUrl ?? undefined}
                  pageName={wikiPageName}
                  icon="external"
                  hintText="Open on ddowiki"
                />
              )}
            </div>
            {(level !== null || epicLevel !== null) && (
              <div className="resources-item-source-right">
                <SourceLevel level={level} epicLevel={epicLevel} />
              </div>
            )}
          </div>
          {(details || breadcrumb) && (
            <div className="resources-item-source-subline">
              {details && (
                <div className="resources-item-source-details">
                  <SearchText text={details} />
                </div>
              )}
              {breadcrumb && (
                <span className="resources-item-source-location">
                  <SearchText text={breadcrumb} />
                </span>
              )}
            </div>
          )}
        </>
      }
      rest={
        (costLines.length > 0 || noRecipeReason) && (
          <div className="resources-item-source-details resources-item-source-price">
            {costLines.length > 0 ? (
              <CostLineList lines={costLines} hasDetailLines />
            ) : (
              <SearchText text={noRecipeReason} />
            )}
          </div>
        )
      }
    />
  )
}
