import type {
  ApiAdventurePackDetail,
  ApiEntityReference,
  ApiEventDetail,
  ApiQuestDetail,
  ApiVendorDetail,
  Slug,
} from '../../../lib/api'
import type { CostLine } from '../../../lib/costLine'
import { toEntityReference, type EntityReference } from './entityReferences'
import { toCostLine } from './costLines'

type DirectSource = ApiVendorDetail | ApiAdventurePackDetail
type Place = ApiQuestDetail | ApiEventDetail
type Source = DirectSource | Place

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
  row: Source['items'][number] | Source['augments'][number],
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

function sourceItem(item: Source['items'][number], path: string, prefix: string): SourceItem {
  return {
    ...sourceProduct(item, path, prefix),
    slot: item.slot,
    tier: item.tier ?? null,
  }
}

export function sourceItems(
  items: DirectSource['items'],
  path: string,
  collection = 'items',
): SourceItem[] {
  return items.map((item, index) => sourceItem(item, path, `${collection}[${index}]`))
}

export function sourceAugments(augments: DirectSource['augments'], path: string): SourceAugment[] {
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

export function placeLoot(response: Place, path: string): Loot & { vendorOffers: VendorOffers[] } {
  const given: Loot = { items: [], augments: [] }
  const offersByVendor = new Map<Slug, VendorOffers>()
  function destination(reference: ApiEntityReference | null | undefined, prefix: string): Loot {
    if (!reference) return given
    const vendor = toEntityReference(reference, path, `${prefix}.vendor.`)
    let offers = offersByVendor.get(vendor.slug)
    if (!offers) {
      offers = { vendor, items: [], augments: [] }
      offersByVendor.set(vendor.slug, offers)
    }
    return offers
  }
  for (const [index, item] of response.items.entries()) {
    const prefix = `items[${index}]`
    destination(item.vendor, prefix).items.push(sourceItem(item, path, prefix))
  }
  for (const [index, augment] of response.augments.entries()) {
    const prefix = `augments[${index}]`
    destination(augment.vendor, prefix).augments.push(sourceProduct(augment, path, prefix))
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
