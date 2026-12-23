import { Fragment, useState, type JSX, type ReactNode } from 'react'
import { CostLineList, type CostLineListEntry, WikiLinkIcon, Select } from '../../../../components'

export function SourceRow({
  title,
  wikiPageName,
  wikiUrl,
  fact,
  details,
  breadcrumb,
  costAlternatives,
  noRecipeReason,
  costSelection,
  canFoldCosts = true,
  reservedCostLines,
}: {
  title: ReactNode
  wikiPageName?: string
  wikiUrl?: string | null
  fact?: ReactNode
  details?: ReactNode
  breadcrumb?: ReactNode
  costAlternatives: readonly (readonly CostLineListEntry[])[]
  noRecipeReason?: string | null
  costSelection?: { labels: readonly string[]; index: number; onSelect?: (index: number) => void }
  canFoldCosts?: boolean
  reservedCostLines?: readonly CostLineListEntry[]
}): JSX.Element {
  const [areCostsExpanded, setAreCostsExpanded] = useState(false)
  const costLineCount = costAlternatives.reduce((count, lines) => count + lines.length, 0)
  const hasCostFold = canFoldCosts && costLineCount > 2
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
      {(details || breadcrumb || (costSelection && costSelection.labels.length > 1)) && (
        <div className="resources-item-source-subline">
          {details && <div className="resources-item-source-details">{details}</div>}
          {breadcrumb && <span className="resources-item-source-location">{breadcrumb}</span>}
          {costSelection && costSelection.labels.length > 1 && (
            <Select
              label="Recipe"
              value={String(costSelection.index)}
              options={costSelection.labels.map((label, index) => ({
                label,
                value: String(index),
              }))}
              onChange={(value) => costSelection.onSelect?.(Number(value))}
              isDisabled={!costSelection.onSelect}
            />
          )}
        </div>
      )}
      {(costLineCount > 0 || noRecipeReason || reservedCostLines) && (
        <div
          className={`resources-item-source-details resources-item-source-price${reservedCostLines ? ' resources-item-source-price--reserved' : ''}`}
        >
          {reservedCostLines && (
            <div className="resources-item-source-cost-reserve" aria-hidden inert>
              <CostLineList lines={reservedCostLines} hasDetailLines />
            </div>
          )}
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
          {costSelection ? (
            <div className="resources-item-source-cost-options">
              {costAlternatives.map((lines, index) => (
                <div
                  key={index}
                  className="resources-item-source-cost-option"
                  inert={index !== costSelection.index}
                  aria-hidden={index !== costSelection.index}
                  data-active={index === costSelection.index}
                >
                  {lines.length ? (
                    <CostLineList lines={lines} hasDetailLines />
                  ) : (
                    <span>No cost listed</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            costLineCount > 0 &&
            (!hasCostFold || areCostsExpanded) &&
            costAlternatives.map((lines, index) => (
              <Fragment key={index}>
                {index > 0 && <span className="resources-item-source-cost-alternative">or</span>}
                {lines.length > 0 ? (
                  <CostLineList lines={lines} hasDetailLines />
                ) : (
                  <span>No cost listed</span>
                )}
              </Fragment>
            ))
          )}
        </div>
      )}
    </li>
  )
}
