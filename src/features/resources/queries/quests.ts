import {
  apiDetailPath,
  nullableApiName,
  apiResponseDiagnosticPath,
  type Slug,
  assertApiResponseFields,
  fetchApiJson,
  type ApiQuestDetail,
} from '../../../lib/api'

import { placeLoot, type VendorOffers } from './placeLoot'
import type { AugmentSummary } from './items'

export interface QuestDetail {
  slug: Slug
  name: string
  pack: string | null
  patron: string | null
  level: number | null
  epicLevel: number | null
  isRaid: boolean
  vendorOffers: VendorOffers[]
  augments: Pick<AugmentSummary, 'slug' | 'name' | 'minimumLevel'>[]
  items: Array<{ slug: Slug; name: string; slot: string; minimumLevel: number | null }>
}

export function toQuestDetail(
  apiQuest: ApiQuestDetail,
  path = apiResponseDiagnosticPath('quests', apiQuest?.slug),
): QuestDetail {
  assertApiResponseFields(apiQuest, path, {
    slug: 'string',
    name: 'string',
    items: 'array',
    augments: 'array',
  })
  const { items, augments, vendorOffers } = placeLoot(apiQuest, path)
  return {
    slug: apiQuest.slug,
    vendorOffers,
    name: apiQuest.name,
    pack: nullableApiName(apiQuest.pack, path, 'pack'),
    patron: nullableApiName(apiQuest.patron ?? null, path, 'patron'),
    level: apiQuest.level,
    epicLevel: apiQuest.epic_level,
    isRaid: apiQuest.is_raid,
    items: items.map(({ slug, name, slot, minimumLevel }) => ({
      slug,
      name,
      slot,
      minimumLevel,
    })),
    augments: augments.map(({ slug, name, minimumLevel }) => ({
      slug,
      name,
      minimumLevel,
    })),
  }
}

export async function fetchQuest(slug: Slug): Promise<QuestDetail> {
  const path = apiDetailPath('quests', slug)
  return toQuestDetail(await fetchApiJson<ApiQuestDetail>(path), path)
}
