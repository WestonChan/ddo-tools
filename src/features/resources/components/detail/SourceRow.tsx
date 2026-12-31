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

export function SourceRow({
  sourceKey,
  title,
  wikiPageName,
  wikiUrl,
  fact,
  details,
  breadcrumb,
  costLines,
  noRecipeReason,
}: {
  sourceKey?: string
  title: ReactNode
  wikiPageName?: string
  wikiUrl?: string | null
  fact?: ReactNode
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
                <SearchText text={title} />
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
            {fact && (
              <div className="resources-item-source-right">
                <SearchText text={fact} />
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
