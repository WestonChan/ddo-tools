import { Fragment, useState, type JSX, type ReactNode } from 'react'
import { CostLineList, type CostLineListEntry, WikiLinkIcon } from '../../../../components'

export function SourceRow({
  title,
  wikiPageName,
  wikiUrl,
  fact,
  details,
  breadcrumb,
  costAlternatives,
  noRecipeReason,
}: {
  title: ReactNode
  wikiPageName?: string
  wikiUrl?: string | null
  fact?: ReactNode
  details?: ReactNode
  breadcrumb?: ReactNode
  costAlternatives: readonly (readonly CostLineListEntry[])[]
  noRecipeReason?: string | null
}): JSX.Element {
  const [areCostsExpanded, setAreCostsExpanded] = useState(false)
  const costLineCount = costAlternatives.reduce((count, lines) => count + lines.length, 0)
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
            <button
              type="button"
              className="detail-card__more resources-item-source-cost-toggle focus-ring-proxy"
              aria-expanded={areCostsExpanded}
              onClick={() => setAreCostsExpanded((wasExpanded) => !wasExpanded)}
            >
              {costLineCount} ingredients · {areCostsExpanded ? 'Hide' : 'Show'}
            </button>
          )}
          {costLineCount > 0 &&
            (!hasCostFold || areCostsExpanded) &&
            costAlternatives.map((lines, index) => (
              <Fragment key={index}>
                {index > 0 && <span className="resources-item-source-cost-alternative">or</span>}
                {lines.length > 0 ? <CostLineList lines={lines} /> : <span>No cost listed</span>}
              </Fragment>
            ))}
        </div>
      )}
    </li>
  )
}
