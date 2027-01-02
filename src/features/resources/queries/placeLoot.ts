import type { ApiSourceItem, ApiSourceAugment, Slug } from '../../../lib/api'
import type { CostLine } from '../../../lib/costLine'
import { toCostLine } from './costLines'

interface SourceProduct {
  slug: Slug
  name: string
  minimumLevel: number | null
  isRareLoot: boolean
  chest: string | null
  price: CostLine[]
}

export interface SourceItem extends SourceProduct {
  slot: string
  tier: string | null
}

export type SourceAugment = SourceProduct

function sourceProduct(
  row: ApiSourceItem | ApiSourceAugment,
  path: string,
  prefix: string,
): SourceProduct {
  return {
    slug: row.slug,
    name: row.name,
    minimumLevel: 'min_level' in row ? row.min_level : (row.minimum_level ?? null),
    isRareLoot: row.is_rare ?? false,
    chest: row.chest ?? null,
    price: (row.price ?? []).map((line, index) =>
      toCostLine(line, path, `${prefix}.price[${index}].`),
    ),
  }
}

export function sourceItems(
  items: ApiSourceItem[],
  path: string,
  collection = 'items',
): SourceItem[] {
  return items.map((item, index) => ({
    ...sourceProduct(item, path, `${collection}[${index}]`),
    slot: item.slot,
    tier: item.tier ?? null,
  }))
}

export function sourceAugments(augments: ApiSourceAugment[], path: string): SourceAugment[] {
  return augments.map((augment, index) => sourceProduct(augment, path, `augments[${index}]`))
}
