import type { JSX, ReactNode } from 'react'
import { WikiLinkIcon } from '../../../../components'
import type { CostLine } from '../../../../lib/costLine'
import type { ItemDefinitionOwner } from './ItemDefinitionHoverAnchor'
import { ResourceCostLineList } from './ResourceCostLineList'
import type { OpenItem } from './useOpenItemFromCard'

export function SourceRow({
  title,
  wikiPageName,
  wikiUrl,
  fact,
  details,
  breadcrumb,
  costs,
  owner,
  onOpenItem,
}: {
  title: ReactNode
  wikiPageName?: string
  wikiUrl?: string | null
  fact?: ReactNode
  details?: ReactNode
  breadcrumb?: ReactNode
  costs: readonly CostLine[]
  owner: ItemDefinitionOwner | null
  onOpenItem?: OpenItem
}): JSX.Element {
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
      {costs.length > 0 && (
        <div className="resources-item-source-details resources-item-source-price">
          <ResourceCostLineList costs={costs} owner={owner} onOpenItem={onOpenItem} />
        </div>
      )}
    </li>
  )
}
