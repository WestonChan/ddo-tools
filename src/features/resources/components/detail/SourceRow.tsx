import { useState, type JSX, type ReactNode } from 'react'
import { CostLineList, type CostLineListEntry, WikiLinkIcon } from '../../../../components'
import { FoldLine } from './FoldLine'

export function SourceRow({
  title,
  wikiPageName,
  wikiUrl,
  fact,
  details,
  breadcrumb,
  costLines,
  noRecipeReason,
}: {
  title: ReactNode
  wikiPageName?: string
  wikiUrl?: string | null
  fact?: ReactNode
  details?: ReactNode
  breadcrumb?: ReactNode
  costLines: readonly CostLineListEntry[]
  noRecipeReason?: string | null
}): JSX.Element {
  const [areCostsExpanded, setAreCostsExpanded] = useState(false)
  const costLineCount = costLines.length
  const hasCostFold = costLineCount > 2
  return (
    <li className="resources-item-source-row">
      <div className="resources-item-source-head">
        <div className="resources-item-source-name">
          <span className="resources-item-source-title focus-ring-proxy focus-ring-proxy--container">
            {title}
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
        {fact && <div className="resources-item-source-right">{fact}</div>}
      </div>
      {(details || breadcrumb) && (
        <div className="resources-item-source-subline">
          {details && <div className="resources-item-source-details">{details}</div>}
          {breadcrumb && <span className="resources-item-source-location">{breadcrumb}</span>}
        </div>
      )}
      {(costLineCount > 0 || noRecipeReason) && (
        <div className="resources-item-source-details resources-item-source-price">
          {costLineCount === 0 && noRecipeReason}
          {hasCostFold && (
            <FoldLine
              className="resources-item-source-cost-toggle"
              isExpanded={areCostsExpanded}
              onToggle={() => setAreCostsExpanded((wasExpanded) => !wasExpanded)}
              actionLabel={areCostsExpanded ? 'Hide' : 'Show'}
            >
              {costLineCount} ingredients
            </FoldLine>
          )}
          {(!hasCostFold || areCostsExpanded) && <CostLineList lines={costLines} hasDetailLines />}
        </div>
      )}
    </li>
  )
}
