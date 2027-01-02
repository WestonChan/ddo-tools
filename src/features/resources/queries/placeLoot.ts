import type { ApiSourceItem, ApiSourceAugment, Slug } from '../../../lib/api'
import type { CostLine } from '../../../lib/costLine'
import { toEntityReference, type EntityReference } from './entityReferences'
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

interface Loot {
  items: SourceItem[]
  augments: SourceAugment[]
}

export interface VendorOffers extends Loot {
  vendor: EntityReference
}

function uniqueProducts<Row extends SourceProduct>(rows: Row[]): Row[] {
  return [...new Map(rows.map((row) => [row.slug, row])).values()]
}

export function placeLoot(
  response: { items: ApiSourceItem[]; augments: ApiSourceAugment[] },
  path: string,
): Loot & { vendorOffers: VendorOffers[] } {
  const given: Loot = { items: [], augments: [] }
  const offersByVendor = new Map<Slug, VendorOffers>()
  function destination(row: ApiSourceItem | ApiSourceAugment, prefix: string): Loot {
    if (!row.vendor) return given
    const vendor = toEntityReference(row.vendor, path, `${prefix}.vendor.`)
    let offers = offersByVendor.get(vendor.slug)
    if (!offers) {
      offers = { vendor, items: [], augments: [] }
      offersByVendor.set(vendor.slug, offers)
    }
    return offers
  }
  for (const [index, item] of sourceItems(response.items, path).entries()) {
    destination(response.items[index], `items[${index}]`).items.push(item)
  }
  for (const [index, augment] of sourceAugments(response.augments, path).entries()) {
    destination(response.augments[index], `augments[${index}]`).augments.push(augment)
  }
  const vendorOffers = [...offersByVendor.values()].sort((left, right) =>
    left.vendor.name.localeCompare(right.vendor.name),
  )
  for (const loot of [given, ...vendorOffers]) {
    loot.items = uniqueProducts(loot.items)
    loot.augments = uniqueProducts(loot.augments)
  }
  return { ...given, vendorOffers }
}
