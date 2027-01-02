import {
  AugmentDetailCard,
  AugmentHoverCard,
  QuestDetailCard,
  QuestHoverCard,
  SetDetailCard,
  SetHoverCard,
  SourceDetailCard,
  SourceHoverCard,
  ItemDetailCard,
  ItemHoverCard,
  BonusDetailCard,
  BonusHoverCard,
} from '../components/detail/ResourceCard'
import type { CardKind } from '../components/detail/cardReferences'
import type { ReactNode } from 'react'

import { itemSlots, type Effect, type Item, type ItemSource } from '../queries/items'
import { hashKey, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { GALLERY_CRAFTING_SYSTEMS, GALLERY_SOCKET_TYPES } from './galleryFilters'
import { GALLERY_WORKSHOP } from './galleryReferences'
import { GALLERY_SPECIMENS } from './gallerySpecimens'
import { itemSlotRows, SLOT_ROW_DECLARATIONS } from '../components/detail/effectRows'
import { socketChoiceKey, type SocketChoice } from '../queries/socketChoices'
import { socketChoicesQueryOptions } from '../queries/useSocketChoices'
import {
  API_NETWORK_ERROR,
  ApiError,
  type ApiEffectDetail,
  type ApiNote,
  type Slug,
} from '../../../lib/api'

import type { QuestDetail } from '../queries/quests'
import type { SourceDetail } from '../queries/sources'
import {
  augmentDetailQueryOptions,
  effectDetailQueryOptions,
  itemDetailQueryOptions,
  questDetailQueryOptions,
  setDetailQueryOptions,
  sourceDetailQueryOptions,
} from '../queries/useItems'
import {
  GALLERY_AUGMENTS,
  GALLERY_AUGMENT_DETAILS,
  GALLERY_FAILED_SET_OPTION,
  GALLERY_SLOT_EXAMPLES,
  GALLERY_SELLER_QUEST,
  GALLERY_PLACE_VENDORS,
  GALLERY_ITEMS,
  GALLERY_LONG_UPGRADE,
  GALLERY_SETS,
  gallerySourceDetail,
  gallerySlug,
} from './galleryItems'
interface GalleryQueryEntry {
  queryKey: QueryKey
  data: unknown
}
const SOURCE_DETAIL_KIND_BY_ITEM_SOURCE_KIND: Partial<
  Record<ItemSource['kind'], SourceDetail['kind']>
> = {
  adventurePack: 'adventurePack',
  craftingSystem: 'craftingSystem',
  vendor: 'vendor',
  event: 'event',
}
const EFFECT_NOTES_BY_SLUG = new Map<Slug, ApiNote[]>([
  [
    gallerySlug('noted-resistance'),
    [
      {
        kind: 'unverified',
        field: null,
        qualifier: null,
        text: 'This effect description still needs verification.',
        intended: null,
        assumed: 'Competence',
        in_game: false,
        recorded: '2026-10-23',
      },
    ],
  ],
])
function emptyEffectCarrierPage<Key extends 'items' | 'augments' | 'set_tiers'>(
  key: Key,
  total: number,
): {
  total: number
  limit: number
  offset: number
} & Record<Key, never[]> {
  return { total, limit: 0, offset: 0, [key]: [] } as {
    total: number
    limit: number
    offset: number
  } & Record<Key, never[]>
}
function effectDetailFor(
  effect: Pick<Effect, 'name' | 'slug'> & Partial<Effect>,
  carrierCount: number,
): ApiEffectDetail {
  return {
    notes: EFFECT_NOTES_BY_SLUG.get(effect.slug) ?? [],
    slug: effect.slug,
    name: effect.name,
    kind: effect.kind ?? 'effect',
    verbose_name_template: effect.verboseName ?? null,
    description_template: effect.description,
    wiki_url: null,
    default_value: effect.value,
    default_value2: effect.value2,
    tier: effect.tier
      ? {
          group: effect.tier.group,
          rank: effect.tier.rank,
          steps: [1, 2, 3].map((rank) => ({ slug: effect.slug, name: effect.name, rank })),
        }
      : null,
    bonuses: [],
    damage: [],
    items: emptyEffectCarrierPage('items', carrierCount),
    augments: emptyEffectCarrierPage('augments', 0),
    set_tiers: emptyEffectCarrierPage('set_tiers', 0),
  }
}
function allGalleryEffects(): Effect[] {
  return [
    ...GALLERY_ITEMS.flatMap((item) => item.effects),
    ...GALLERY_ITEMS.flatMap((item) =>
      itemSlots(item).flatMap((socket) => socket.options.flatMap((option) => option.effects)),
    ),
    ...GALLERY_SETS.flatMap((set) => set.tiers.flatMap((tier) => tier.effects)),
    ...GALLERY_AUGMENT_DETAILS.flatMap((augment) => augment.effects),
  ]
}
function addTarget(owner: ApiEffectDetail, rule: ApiEffectDetail['bonuses'][number]): void {
  if (owner.slug === rule.target_slug) return
  if (
    rule.target_slug &&
    owner.bonuses.some(
      (bonus) => bonus.target_slug === rule.target_slug && bonus.bonus_type === rule.bonus_type,
    )
  )
    return
  owner.bonuses.push(rule)
}

function galleryEffectDetails(): ApiEffectDetail[] {
  const effects = allGalleryEffects()
  const counts = new Map<Slug, number>()
  for (const item of GALLERY_ITEMS)
    for (const effect of item.effects) counts.set(effect.slug, (counts.get(effect.slug) ?? 0) + 1)
  const details = new Map(
    effects.map((effect) => [effect.slug, effectDetailFor(effect, counts.get(effect.slug) ?? 0)]),
  )
  for (const effect of effects) {
    const detail = details.get(effect.slug)!
    for (const { statName, statSlug, statCategory, group, bonusType, scale } of effect.bonuses) {
      if (statSlug && !details.has(statSlug))
        details.set(statSlug, {
          ...effectDetailFor({ slug: statSlug, name: statName, kind: 'stat' }, 0),
          category: statCategory,
        })
      if (group && !details.has(group.slug))
        details.set(group.slug, effectDetailFor({ ...group, kind: 'group' }, 0))
      const rule = { amount_from: 1, scale, rounding: 'down', bonus_type: bonusType }
      if (group)
        addTarget(detail, {
          ...rule,
          target_kind: 'group',
          target: group.name,
          target_slug: group.slug,
        })
      const owner = group ? details.get(group.slug)! : detail
      addTarget(owner, { ...rule, target_kind: 'stat', target: statName, target_slug: statSlug })
    }
  }
  return [...details.values()]
}
function questDetailFor(quest: Item['quests'][number]): QuestDetail {
  return {
    slug: quest.slug,
    name: quest.name,
    pack: quest.pack,
    patron: quest.patron,
    level: quest.level,
    epicLevel: quest.epicLevel,
    isRaid: quest.isRaid,
    augments: [],
    vendorOffers: [],
    items: GALLERY_ITEMS.filter((item) =>
      item.quests.some((candidate) => candidate.slug === quest.slug),
    ).map((item) => ({
      slug: item.slug,
      name: item.name,
      slot: item.equipmentSlot,
      minimumLevel: item.minimumLevel,
    })),
  }
}
function sourceReferences(item: Item): Array<{
  kind: SourceDetail['kind']
  slug: Slug
  name: string
}> {
  return [
    ...[...item.adventurePackDrops, ...item.sourcesBeyondQuests].flatMap((source) => {
      const kind = SOURCE_DETAIL_KIND_BY_ITEM_SOURCE_KIND[source.kind]
      return kind && source.slug ? [{ kind, slug: source.slug, name: source.name }] : []
    }),
    ...item.craftingSlots.flatMap((slot) =>
      slot.craftingSystem ? [{ kind: 'craftingSystem' as const, ...slot.craftingSystem }] : [],
    ),
    ...item.questChains.map(({ slug, name }) => ({ kind: 'questChain' as const, slug, name })),
    ...item.sagas.map(({ slug, name }) => ({ kind: 'saga' as const, slug, name })),
  ]
}
interface GalleryCardEntry extends GalleryQueryEntry {
  kind: CardKind
  renderPair: () => ReactNode
}

export function galleryCardEntries(): GalleryCardEntry[] {
  return [
    ...[...GALLERY_ITEMS, GALLERY_LONG_UPGRADE].map((item) => ({
      kind: 'item' as const,
      renderPair: () => (
        <>
          <ItemDetailCard item={item} />
          <ItemHoverCard item={item} />
        </>
      ),
      queryKey: itemDetailQueryOptions(item.slug).queryKey,
      data: item,
    })),
    ...GALLERY_SETS.map((set) => ({
      kind: 'set' as const,
      renderPair: () => (
        <>
          <SetDetailCard setSlug={set.slug} />
          <SetHoverCard setSlug={set.slug} />
        </>
      ),
      queryKey: setDetailQueryOptions(set.slug).queryKey,
      data: set,
    })),
    ...galleryEffectDetails().map((effect) => ({
      kind: 'enchantment' as const,
      renderPair: () => (
        <>
          <BonusDetailCard detailSlug={effect.slug} />
          <BonusHoverCard detailSlug={effect.slug} />
        </>
      ),
      queryKey: effectDetailQueryOptions(effect.slug).queryKey,
      data: effect,
    })),
    ...[
      ...GALLERY_ITEMS.flatMap((item) => item.quests.map(questDetailFor)),
      GALLERY_SELLER_QUEST,
    ].map((quest) => ({
      kind: 'quest' as const,
      renderPair: () => (
        <>
          <QuestDetailCard questSlug={quest.slug} />
          <QuestHoverCard questSlug={quest.slug} />
        </>
      ),
      queryKey: questDetailQueryOptions(quest.slug).queryKey,
      data: quest,
    })),
    ...[
      ...GALLERY_ITEMS.flatMap(sourceReferences),
      ...GALLERY_CRAFTING_SYSTEMS.map(({ slug, name }) => ({
        kind: 'craftingSystem' as const,
        slug,
        name,
      })),
      ...GALLERY_SOCKET_TYPES.flatMap((socket) =>
        socket.crafting_system
          ? [{ kind: 'craftingSystem' as const, ...socket.crafting_system }]
          : [],
      ),
      ...GALLERY_SPECIMENS.flatMap((specimen) =>
        specimen.section === 'source-cards' ? [specimen.source] : [],
      ),
    ]
      .map(({ kind, slug, name }) => gallerySourceDetail(kind, slug, name))
      .concat(GALLERY_WORKSHOP, GALLERY_PLACE_VENDORS)
      .map((source) => ({
        kind: source.kind,
        queryKey: sourceDetailQueryOptions(source.kind, source.slug).queryKey,
        data: source,
        renderPair: () => (
          <>
            <SourceDetailCard source={source} />
            <SourceHoverCard source={source} />
          </>
        ),
      })),
    ...GALLERY_AUGMENT_DETAILS.map((augment) => ({
      kind: 'augment' as const,
      renderPair: () => (
        <>
          <AugmentDetailCard augmentSlug={augment.slug} />
          <AugmentHoverCard augmentSlug={augment.slug} />
        </>
      ),
      queryKey: augmentDetailQueryOptions(augment.slug).queryKey,
      data: augment,
    })),
  ]
}

function galleryQueryEntries(): GalleryQueryEntry[] {
  return [
    ...GALLERY_SPECIMENS.flatMap((specimen) => {
      if (!('itemSlug' in specimen) || !specimen.itemSlug) return []
      const item = GALLERY_ITEMS.find((item) => item.slug === specimen.itemSlug)!
      const example = GALLERY_SLOT_EXAMPLES.find((example) => example.item.slug === item.slug)
      return itemSlotRows(item, specimen.socketPicks).flatMap((row) => {
        const address = row.socket?.choiceAddress
        if (!address) return []
        const first = specimen.itemMatch?.[
          SLOT_ROW_DECLARATIONS[row.socket!.definition.kind].collection
        ].find((match) => row.key === `socket-${match.sortOrder}`)?.first
        const choices: SocketChoice[] =
          address.kind === 'augment'
            ? GALLERY_AUGMENTS.filter((augment) => augment.slots.includes(address.slotLabel)).map(
                (augment) => ({ kind: 'augment' as const, augment }),
              )
            : (
                itemSlots(item).find((slot) => slot.optionSetSlug === address.optionSetSlug)
                  ?.options ?? []
              ).map((option, position) => ({ kind: 'option', option, position }))
        return [undefined, specimen.matchParameters].map((parameters) => ({
          queryKey: socketChoicesQueryOptions(address, '', parameters).queryKey!,
          data: choices.map((choice) => {
            const matchingChoice = parameters
              ? example?.matchingChoices?.find(
                  (matched) => socketChoiceKey(matched) === socketChoiceKey(choice),
                )
              : undefined
            const isFirst =
              first?.kind === 'augment'
                ? choice.kind === 'augment' && first.slug === choice.augment.slug
                : first?.kind === 'option' &&
                  address.kind === 'option' &&
                  first.optionSetSlug === address.optionSetSlug &&
                  choice.kind === 'option' &&
                  first.position === choice.position
            const matched = parameters && isFirst ? first!.matched : null
            return (
              matchingChoice ??
              (choice.kind === 'augment'
                ? { ...choice, augment: { ...choice.augment, matched } }
                : { ...choice, option: { ...choice.option, matched } })
            )
          }),
        }))
      })
    }),
    ...galleryCardEntries(),
  ]
}
export function seedGalleryQueries(queryClient: QueryClient): QueryKey[] {
  const entries = galleryQueryEntries()
  for (const { queryKey, data } of entries) queryClient.setQueryData(queryKey, data)
  return entries.map(({ queryKey }) => queryKey)
}
export function galleryQueryResponse(queryKey: QueryKey): unknown {
  const failedSetKey = setDetailQueryOptions(GALLERY_FAILED_SET_OPTION.sets[0].slug).queryKey
  if (hashKey(queryKey) === hashKey(failedSetKey))
    throw new ApiError(API_NETWORK_ERROR, 0, 'Failed to fetch')
  const entries = galleryQueryEntries()
  const exact = entries.find((entry) => hashKey(entry.queryKey) === hashKey(queryKey))
  if (exact) return exact.data
  if (queryKey[0] === 'socket-choices') {
    const [kind, address, searchQuery, parameters] = queryKey
    const unfiltered = entries.find(
      (entry) => hashKey(entry.queryKey) === hashKey([kind, address, '', parameters]),
    )
    const query = String(searchQuery).trim().toLowerCase()
    return ((unfiltered?.data ?? []) as SocketChoice[]).filter((choice) =>
      (choice.kind === 'augment' ? choice.augment.name : choice.option.name)
        .toLowerCase()
        .includes(query),
    )
  }
  throw new Error(`Unseeded gallery query: ${hashKey(queryKey)}`)
}
