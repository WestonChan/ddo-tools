import type { JSX } from 'react'
import { ApiErrorNotice } from '../../../../components'
import type { CostLineTarget } from './costLineTargets'

export const ITEM_DEFINITION_STATES = ['loading', 'unavailable', 'failed'] as const
export type ItemDefinitionState = (typeof ITEM_DEFINITION_STATES)[number]

export function itemDefinitionStatus(
  target: Exclude<CostLineTarget, 'item'>,
  status:
    | { state: Exclude<ItemDefinitionState, 'failed'> }
    | { state: 'failed'; error: unknown; path: string; onRetry: () => void },
): JSX.Element | string {
  const label = target === 'itemList' ? 'Item list' : 'Item rule'
  switch (status.state) {
    case 'loading':
      return `Loading ${label.toLowerCase()}…`
    case 'unavailable':
      return `${label} unavailable`
    case 'failed':
      return (
        <ApiErrorNotice
          error={status.error}
          path={status.path}
          onRetry={status.onRetry}
          missingResourceName="source"
        />
      )
  }
}
