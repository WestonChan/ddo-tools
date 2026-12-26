import type { ReactNode } from 'react'
import { apiResponseDiagnosticPath, type Slug } from '../../../../lib/api'
import { ApiErrorNotice } from '../../../../components'
import { useItem } from '../../queries/useItems'
import type { Item } from '../../queries/items'

interface ItemCardContent {
  itemQuery: ReturnType<typeof useItem>
  item: Item | null
  status: ReactNode
}

export function useItemCardContent(itemSlug: Slug | null): ItemCardContent {
  const itemQuery = useItem(itemSlug)
  const item = itemQuery.data ?? null
  const status = itemQuery.error ? (
    <ApiErrorNotice
      error={itemQuery.error}
      path={apiResponseDiagnosticPath('items', itemSlug)}
      missingResourceName="item"
      onRetry={() => void itemQuery.refetch()}
    />
  ) : !item ? (
    itemQuery.isPending ? (
      'Loading item…'
    ) : (
      'Item unavailable'
    )
  ) : null
  return {
    itemQuery,
    item,
    status,
  }
}
