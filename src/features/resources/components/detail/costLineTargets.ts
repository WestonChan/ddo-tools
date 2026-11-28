import type { ApiCostLineKind } from '../../../../lib/api'

export type CostLineTarget = 'item' | 'itemList' | 'itemRule'

export const COST_LINE_TARGETS = {
  ingredient: null,
  item: 'item',
  item_list: 'itemList',
  item_rule: 'itemRule',
  vendor_currency: null,
} as const satisfies Record<ApiCostLineKind, CostLineTarget | null>
