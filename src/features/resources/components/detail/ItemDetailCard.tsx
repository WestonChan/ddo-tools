import { useQueries } from '@tanstack/react-query'
import { socketChoicesQueryOptions } from '../../queries/useSocketChoices'
import { socketChoiceKey, socketMatchRequests } from '../../queries/socketChoices'
import { useLayoutEffect, useRef, useState, type JSX, type ReactNode } from 'react'
import { apiDetailPath, type Slug, type ApiQueryParameters } from '../../../../lib/api'
import {
  ApiErrorNotice,
  StructuredDetailCard,
  type DetailCardDefinition,
  type DetailCardFact,
  DetailStats,
  Fold,
  SeparatedFacts,
  type DetailStat,
  type CostLineListEntry,
} from '../../../../components'
import { ItemHeaderActions } from './ItemHeaderActions'
import { itemDetailSection } from './itemDetailSections'
import { DETAIL_TITLE_ID } from '../../resourceCategories'
import { EffectListBriefView, EffectListFullView } from './EffectList'
import { NoteBadges } from './NoteMarker'
import { itemEffectRows, itemSlotRows, setEffectRows, type EffectRow } from './effectRows'
import { resourceStatusDefinition } from './resourceStatusDefinition'
import { ResourceStatusView } from './ResourceStatusView'
import { useSets } from '../../queries/useItems'
import { mergedMatchEvidence } from '../../queries/matchEvidence'
import { sentenceCased } from './sentenceCased'
import { SourceRow } from './SourceRow'
import { QuestHoverAnchor, SourceHoverAnchor, type SourceHoverKind } from './ResourceHoverCards'
import type {
  Item,
  ItemMatch,
  ItemSource,
  ItemSourceKind,
  ItemClickie,
  ItemWeaponStats,
  ItemArmorStats,
} from '../../queries/items'
import { resourceCostLines } from './resourceCostLines'
import { recipeCostLines } from './recipeCostLines'
import { DetailHintMark } from './DetailHintMark'
import { CostToCraft } from './CostToCraft'
import { craftingPickCosts, craftingCostTotals } from './craftingPickCosts'
import { recipeAlternatives } from './recipeAlternatives'
import type { ItemDefinitionOwner } from './ItemDefinitionHoverAnchor'
import { SocketPicksContext } from '../../contexts/SocketPicksContext'

import {
  EMPTY_SOCKET_PICKS_INPUT,
  SOCKET_PICKS_NOTICES,
  type SocketPicks,
  type SocketPicksInput,
} from './socketPicks'

const ITEM_SOURCE_LABELS: Record<ItemSourceKind, string | null> = {
  adventurePack: 'Anywhere in the pack',
  craftingSystem: 'Crafted at',
  challengePack: 'Challenge rewards',
  vendor: 'Sold by',
  event: 'Event reward',
  starter: null,
}

function itemSourceDescriptorParts(itemSource: ItemSource): string[] {
  return [
    ITEM_SOURCE_LABELS[itemSource.kind],
    itemSource.vendorLocation,
    itemSource.chest ? sentenceCased(itemSource.chest) : null,
  ].filter((descriptorPart): descriptorPart is string => Boolean(descriptorPart))
}

const SOURCE_KINDS_WITH_WIKI_PAGE_NAMED_AFTER_SOURCE: ReadonlySet<ItemSourceKind> = new Set([
  'adventurePack',
])

type ItemDetailKind = 'shield' | 'weapon' | 'armor' | 'other'

function itemDetailKind(item: Item): ItemDetailKind {
  if (item.armorStats && (item.category === 'Shield' || item.armorStats.shieldBonus !== null))
    return 'shield'
  if (item.weaponStats) return 'weapon'
  if (item.armorStats) return 'armor'
  return 'other'
}

function toItemAttributeStats(item: Item): DetailStat[] {
  const attributes: DetailStat[] = []
  if (item.material) attributes.push({ label: 'Material', value: item.material, isNumeric: false })
  if (item.requiredRace)
    attributes.push({ label: 'Race', value: item.requiredRace, isNumeric: false })
  return attributes
}

const ABILITY_ABBREVIATION_BY_NAME: Readonly<Record<string, string>> = {
  Strength: 'STR',
  Dexterity: 'DEX',
  Constitution: 'CON',
  Intelligence: 'INT',
  Wisdom: 'WIS',
  Charisma: 'CHA',
}

function toPrimaryWeaponStats(
  weaponStats: ItemWeaponStats,
  enhancementBonus: number | null,
): DetailStat[] {
  const primaryStats: DetailStat[] = []
  const { baseDiceCount, baseDiceSides, baseDiceBonus, damageMultiplier } = weaponStats
  if (
    baseDiceCount !== null &&
    baseDiceSides !== null &&
    Number.isInteger(baseDiceCount) &&
    Number.isInteger(baseDiceSides) &&
    baseDiceCount > 0 &&
    baseDiceSides > 0
  ) {
    const dice = `${baseDiceCount}d${baseDiceSides}`
    const multipliedDice =
      damageMultiplier !== null && damageMultiplier !== 1 ? `${damageMultiplier}[${dice}]` : dice
    const totalBonus = (baseDiceBonus ?? 0) + (enhancementBonus ?? 0)
    const bonus = totalBonus ? `${totalBonus > 0 ? '+' : ''}${totalBonus}` : ''
    primaryStats.push({ label: 'Damage', value: `${multipliedDice}${bonus}`, isNumeric: true })
  }

  const critical = weaponStats.critical?.trim()
  const criticalParts = critical?.match(/^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?\s*\/\s*[x×]\s*(\d+)$/i)
  const threatCount = weaponStats.criticalThreatRange
  const numericRange =
    threatCount !== null && Number.isInteger(threatCount) && threatCount >= 1 && threatCount <= 20
      ? threatCount === 1
        ? '20'
        : `${21 - threatCount}–20`
      : null
  const fallbackRange = criticalParts
    ? criticalParts[2]
      ? `${criticalParts[1]}–${criticalParts[2]}`
      : criticalParts[1]
    : null
  const range = numericRange ?? fallbackRange
  const numericMultiplier = weaponStats.criticalMultiplier
  const multiplier =
    numericMultiplier !== null && Number.isInteger(numericMultiplier) && numericMultiplier > 0
      ? `${numericMultiplier}`
      : criticalParts?.[3]
  if (range) primaryStats.push({ label: 'Crit range', value: range, isNumeric: true })
  if (multiplier)
    primaryStats.push({ label: 'Crit multiplier', value: `×${multiplier}`, isNumeric: true })
  if (!range && !multiplier && critical) {
    primaryStats.push({ label: 'Critical', value: critical, isNumeric: false })
  }
  for (const [label, abilities] of [
    ['Attack mod', weaponStats.attackAbilities],
    ['Damage mod', weaponStats.damageAbilities],
  ] as const) {
    if (abilities.length > 0) {
      primaryStats.push({
        label,
        value: abilities
          .map((ability) => ABILITY_ABBREVIATION_BY_NAME[ability] ?? ability)
          .join(', '),
        isNumeric: false,
        hint: abilities.join(', '),
      })
    }
  }
  return primaryStats
}

function toExtraWeaponStats(weaponStats: ItemWeaponStats): DetailStat[] {
  const rows: DetailStat[] = []
  const details = [
    ['Type', weaponStats.weaponType],
    ['Proficiency', weaponStats.proficiency],
    ['Handedness', weaponStats.handedness],
  ] as const
  for (const [label, rawValue] of details) {
    const value = rawValue?.trim()
    if (value) rows.push({ label, value, isNumeric: false })
  }
  return rows
}

interface ItemStatSection {
  itemSlug: Slug
  primaryStats: DetailStat[]
  extraStats: DetailStat[]
  damageReductionBypasses: string[]
}

function itemStatSection(item: Item, kind: ItemDetailKind): ItemStatSection {
  const itemAttributes = toItemAttributeStats(item)
  const materialStats = itemAttributes.filter((stat) => stat.label === 'Material')
  const labeledArmorStats = item.armorStats ? toLabeledArmorStats(item.armorStats) : []
  const isShield = kind === 'shield'
  let primaryStats: DetailStat[] = []
  let extraStats: DetailStat[] = itemAttributes
  const damageReductionBypasses = item.weaponStats?.damageReductionBypasses ?? []
  if (kind === 'armor' || kind === 'shield') {
    const primaryLabels = isShield
      ? ['Shield bonus', 'Max Dex bonus']
      : ['Armor bonus', 'Max Dex bonus']
    const extraLabels = ['Arcane spell failure', 'Armor check penalty', 'Damage reduction']
    primaryStats = [
      ...primaryLabels.flatMap((label) => labeledArmorStats.filter((stat) => stat.label === label)),
    ]
    extraStats = [
      ...extraLabels.flatMap((label) => labeledArmorStats.filter((stat) => stat.label === label)),
      ...materialStats,
    ]
  } else if (kind === 'weapon' && item.weaponStats) {
    primaryStats = toPrimaryWeaponStats(item.weaponStats, item.enhancementBonus)
    extraStats = [...toExtraWeaponStats(item.weaponStats), ...materialStats]
  }
  return { itemSlug: item.slug, primaryStats, extraStats, damageReductionBypasses }
}

function toLabeledArmorStats(armorStats: ItemArmorStats): DetailStat[] {
  const labeledStats: DetailStat[] = []
  if (armorStats.armorBonus !== null)
    labeledStats.push({
      label: 'Armor bonus',
      value: armorStats.armorBonus,
      isNumeric: true,
    })
  if (armorStats.shieldBonus !== null)
    labeledStats.push({
      label: 'Shield bonus',
      value: armorStats.shieldBonus,
      isNumeric: true,
    })
  if (armorStats.maximumDexterityBonus !== null)
    labeledStats.push({
      label: 'Max Dex bonus',
      value: armorStats.maximumDexterityBonus,
      isNumeric: true,
    })
  if (armorStats.arcaneSpellFailurePercent !== null)
    labeledStats.push({
      label: 'Arcane spell failure',
      displayLabel: 'Spell failure',
      value: `${armorStats.arcaneSpellFailurePercent}%`,
      isNumeric: true,
    })
  if (armorStats.armorCheckPenalty !== null)
    labeledStats.push({
      label: 'Armor check penalty',
      displayLabel: 'Check penalty',
      value: armorStats.armorCheckPenalty,
      isNumeric: true,
    })
  if (armorStats.damageReduction !== null)
    labeledStats.push({
      label: 'Damage reduction',
      displayLabel: 'DR',
      value: armorStats.damageReduction,
      isNumeric: true,
    })
  return labeledStats
}

interface ItemSourceEntry {
  key: string
  name: string
  descriptorParts: string[]
  costLines: CostLineListEntry[]
  noRecipeReason?: string | null
  chests: string[]
  hasWikiPage: boolean
  isRaid: boolean
  isRareLoot: boolean
  level: number | null
  epicLevel: number | null
  pack: string | null
  patron: string | null
  questSlug: Slug | null
  sourceKind: SourceHoverKind | null
  sourceSlug: Slug | null
  wikiUrl: string | null
  onOpenItem?: (slug: Slug, name: string) => void
}

function itemSourceEntries(
  item: Item,
  onOpenItem?: (slug: Slug, name: string) => void,
): ItemSourceEntry[] {
  const sourceEntries = (source: ItemSource): ItemSourceEntry[] => {
    const owner: ItemDefinitionOwner | null =
      source.slug !== null && (source.kind === 'vendor' || source.kind === 'craftingSystem')
        ? { kind: source.kind, slug: source.slug }
        : null
    const costAlternatives =
      source.kind === 'craftingSystem'
        ? recipeAlternatives(source.recipes).map(({ recipes }) =>
            recipeCostLines(recipes[0], owner, onOpenItem),
          )
        : [resourceCostLines(source.price, owner, onOpenItem)]
    const entry: ItemSourceEntry = {
      key: source.key,
      name: source.name,
      descriptorParts: itemSourceDescriptorParts(source),
      noRecipeReason: source.noRecipeReason,
      costLines: [],
      chests: [],
      hasWikiPage:
        source.wikiUrl !== null || SOURCE_KINDS_WITH_WIKI_PAGE_NAMED_AFTER_SOURCE.has(source.kind),
      isRaid: false,
      isRareLoot: source.isRareLoot,
      level: null,
      epicLevel: null,
      pack: null,
      patron: null,
      questSlug: null,
      sourceKind: source.kind,
      sourceSlug: source.slug,
      wikiUrl: source.wikiUrl,
      onOpenItem,
    }
    return costAlternatives.length > 0
      ? costAlternatives.map((lines, index) => ({
          ...entry,
          key: `${entry.key}/price-${index}`,
          costLines: lines,
          noRecipeReason:
            source.kind === 'craftingSystem' && source.recipes.length > 0 && lines.length === 0
              ? 'No cost listed'
              : entry.noRecipeReason,
        }))
      : [entry]
  }
  return [
    ...item.quests.map((quest) => ({
      key: `quest-${quest.slug}`,
      name: quest.name,
      descriptorParts: [
        ...quest.chests.map(sentenceCased),
        ...(quest.isEndReward ? ['End reward'] : []),
      ],
      chests: quest.chests.map(sentenceCased),
      costLines: [],
      hasWikiPage: true,
      isRaid: quest.isRaid,
      isRareLoot: quest.isRareLoot,
      level: quest.level,
      epicLevel: quest.epicLevel,
      pack: quest.pack,
      patron: quest.patron,
      questSlug: quest.slug,
      sourceKind: null,
      sourceSlug: null,
      wikiUrl: null,
      onOpenItem,
    })),
    ...item.adventurePackDrops.flatMap(sourceEntries),
    ...item.questChains.map((chain) => ({
      key: `chain-${chain.slug}`,
      name: chain.name,
      descriptorParts: ['Chain end reward'],
      costLines: [],
      chests: [],
      hasWikiPage: true,
      isRaid: false,
      isRareLoot: chain.isRareLoot,
      level: null,
      epicLevel: null,
      pack: null,
      patron: null,
      questSlug: null,
      sourceKind: 'questChain' as const,
      sourceSlug: chain.slug,
      wikiUrl: chain.wikiUrl,
      onOpenItem,
    })),
    ...item.sagas.map((saga) => ({
      key: `saga-${saga.slug}-${saga.tier}`,
      name: saga.name,
      descriptorParts: ['Saga reward', ...(saga.tier ? [sentenceCased(saga.tier)] : [])],
      costLines: [],
      chests: [],
      hasWikiPage: true,
      isRaid: false,
      isRareLoot: saga.isRareLoot,
      level: null,
      epicLevel: null,
      pack: null,
      patron: null,
      questSlug: null,
      sourceKind: 'saga' as const,
      sourceSlug: saga.slug,
      wikiUrl: saga.wikiUrl,
      onOpenItem,
    })),
    ...item.sourcesBeyondQuests.flatMap(sourceEntries),
  ]
}

function ItemSourceName({ entry }: { entry: ItemSourceEntry }): JSX.Element {
  if (entry.questSlug !== null)
    return (
      <QuestHoverAnchor questSlug={entry.questSlug} onOpenItem={entry.onOpenItem}>
        {entry.name}
      </QuestHoverAnchor>
    )
  if (entry.sourceKind)
    return (
      <SourceHoverAnchor
        kind={entry.sourceKind}
        slug={entry.sourceSlug}
        name={entry.name}
        wikiUrl={entry.wikiUrl}
        onOpenItem={entry.onOpenItem}
      >
        {entry.name}
      </SourceHoverAnchor>
    )
  return <>{entry.name}</>
}

function SourceLevel({
  level,
  epicLevel,
}: Pick<ItemSourceEntry, 'level' | 'epicLevel'>): JSX.Element {
  const className = 'resources-item-source-level'
  const levels = [level, epicLevel].filter((level) => level !== null).join(' / ')
  return level !== null && epicLevel !== null ? (
    <DetailHintMark className={className} text={`Heroic ${level}, epic ${epicLevel}`}>
      Level {levels}
    </DetailHintMark>
  ) : (
    <span className={className}>Level {levels}</span>
  )
}

function ItemSourcesView({ entries }: { entries: readonly ItemSourceEntry[] }): JSX.Element {
  return (
    <ul className="resources-item-source-list">
      {entries.map((entry) => {
        const hasLevel = entry.level !== null || entry.epicLevel !== null
        const breadcrumb = [entry.pack, entry.patron].filter(Boolean).join(' › ')
        const descriptors: ReactNode[] = entry.descriptorParts.map((part) => (
          <span className="resources-item-source-descriptor">
            {entry.chests.includes(part) ? (
              <span className="resources-item-source-chest">{part}</span>
            ) : (
              part
            )}
          </span>
        ))
        if (entry.isRaid) descriptors.push(<span className="resources-item-source-raid">Raid</span>)
        if (entry.isRareLoot)
          descriptors.push(<span className="resources-item-source-rare">Rare</span>)
        return (
          <SourceRow
            key={entry.key}
            title={<ItemSourceName entry={entry} />}
            wikiPageName={entry.hasWikiPage ? entry.name : undefined}
            wikiUrl={entry.wikiUrl}
            fact={hasLevel ? <SourceLevel level={entry.level} epicLevel={entry.epicLevel} /> : null}
            breadcrumb={breadcrumb || null}
            details={descriptors.length > 0 ? <SeparatedFacts facts={descriptors} /> : null}
            costLines={entry.costLines}
            noRecipeReason={entry.noRecipeReason}
          />
        )
      })}
    </ul>
  )
}

function ItemDescriptionView({ entries }: { entries: readonly string[] }): JSX.Element {
  return (
    <>
      {entries.map((description, index) => (
        <p key={index} className="resources-detail-description">
          {description}
        </p>
      ))}
    </>
  )
}

const DESCRIPTION_OVERFLOW_TOLERANCE_PX = 1

function ItemDescriptionBriefView({ entries }: { entries: readonly string[] }): JSX.Element {
  const descriptionText = entries[0]
  const descriptionRef = useRef<HTMLParagraphElement | null>(null)
  const expansion = useState(false)
  const [isExpanded] = expansion
  const [hasOverflow, setHasOverflow] = useState(false)
  useLayoutEffect(() => {
    const description = descriptionRef.current
    if (!description) return
    let isActive = true
    const measureOverflow = (): void => {
      if (isActive && !isExpanded)
        setHasOverflow(
          description.scrollHeight - description.clientHeight > DESCRIPTION_OVERFLOW_TOLERANCE_PX,
        )
    }
    measureOverflow()
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measureOverflow)
    observer?.observe(description)
    const fonts = document.fonts
    fonts?.addEventListener('loadingdone', measureOverflow)
    fonts?.addEventListener('loadingerror', measureOverflow)
    void fonts?.ready?.then(measureOverflow)
    return () => {
      isActive = false
      observer?.disconnect()
      fonts?.removeEventListener('loadingdone', measureOverflow)
      fonts?.removeEventListener('loadingerror', measureOverflow)
    }
  }, [descriptionText, isExpanded])
  return (
    <Fold
      className="resources-brief-description"
      expansion={expansion}
      closedLabel={hasOverflow || isExpanded ? 'Show more' : null}
      first={
        <p
          ref={descriptionRef}
          className={`resources-detail-description resources-detail-description--brief${isExpanded ? ' resources-detail-description--expanded' : ''}`}
        >
          {descriptionText}
        </p>
      }
      rest={null}
    />
  )
}

function ItemStatsView({ entries }: { entries: readonly ItemStatSection[] }): JSX.Element {
  return (
    <>
      {entries.map(({ itemSlug, primaryStats, extraStats, damageReductionBypasses }) => (
        <DetailStats
          key={itemSlug}
          primaryStats={primaryStats}
          extraStats={extraStats}
          damageReductionBypasses={damageReductionBypasses}
        />
      ))}
    </>
  )
}

function ItemClickiesView({ entries }: { entries: readonly ItemClickie[] }): JSX.Element {
  return (
    <ul className="resources-clicky-list">
      {entries.map((clickie) => (
        <li key={clickie.name} className="resources-clicky-row">
          <span className="resources-clicky-name">{clickie.name}</span>
          {clickie.description && (
            <p className="resources-bonus-description">{clickie.description}</p>
          )}
        </li>
      ))}
    </ul>
  )
}

export interface ItemDetailCardProps {
  item: Item | null
  itemMatch?: ItemMatch | null
  matchParameters?: ApiQueryParameters
  socketPicks?: SocketPicksInput
  onOpenItem?: (slug: Slug, name: string) => void
  status?: ReactNode
}

function itemCardSetSlugs(item: Item, slotRows: readonly EffectRow[], picks: SocketPicks): Slug[] {
  const suppressorSocketKeys = new Set(
    slotRows.flatMap((row) => {
      const pick = row.socket && picks.get(row.key)
      return pick?.kind === 'augment' && pick.augment.doesSuppressItemSets ? [row.key] : []
    }),
  )
  const hasSuppressor = suppressorSocketKeys.size > 0
  const slugs = new Set(hasSuppressor ? [] : item.sets.map((set) => set.slug))
  for (const { choicePart, setSlug, socketKey } of slotRows)
    if (choicePart === 'set' && setSlug && (!hasSuppressor || suppressorSocketKeys.has(socketKey!)))
      slugs.add(setSlug)
  return [...slugs]
}

function useItemDetailDefinition({
  item,
  itemMatch = null,
  matchParameters = {},
  socketPicks = EMPTY_SOCKET_PICKS_INPUT,
  onOpenItem,
  status,
}: ItemDetailCardProps): DetailCardDefinition {
  const totalExpansion = useState(false)
  const pickedRows = item
    ? itemSlotRows(item, socketPicks.picks).filter((row) => {
        const address = row.socket?.choiceAddress
        return (
          address &&
          row.socketKey &&
          socketPicks.picks.has(row.socketKey) &&
          socketMatchRequests(address, matchParameters).length > 0
        )
      })
    : []
  const matchQueries = useQueries({
    queries: pickedRows.map((row) =>
      socketChoicesQueryOptions(row.socket!.choiceAddress, '', matchParameters),
    ),
  })
  const pickedMatches = new Map(
    pickedRows.map((row, index) => {
      const picked = socketPicks.picks.get(row.socketKey!)!
      const choice = matchQueries[index].data?.find(
        (choice) => socketChoiceKey(choice) === socketChoiceKey(picked),
      )
      return [
        row.socketKey!,
        choice?.kind === 'augment' ? choice.augment.matched : (choice?.option.matched ?? null),
      ] as const
    }),
  )
  const slotRows = item
    ? itemSlotRows(
        item,
        socketPicks.picks,
        itemMatch,
        Boolean(matchParameters.bonus),
        pickedMatches,
        matchParameters,
        onOpenItem,
      )
    : []
  const setSlugs = item ? itemCardSetSlugs(item, slotRows, socketPicks.picks) : []
  const setQueries = useSets(setSlugs)
  const facts: DetailCardFact[] = [
    {
      label: 'ML',
      value: item?.minimumLevel == null ? null : <span className="num">{item.minimumLevel}</span>,
    },
    { label: 'Gear slot', value: item?.equipmentSlot.trim() || null },
    { label: 'Raid', value: item?.quests.some((quest) => quest.isRaid) ? 'Yes' : null },
    {
      label: 'Rare',
      value:
        item?.quests.some((quest) => quest.isRareLoot) ||
        item?.adventurePackDrops.some((source) => source.isRareLoot) ||
        item?.sourcesBeyondQuests.some((source) => source.isRareLoot) ||
        item?.questChains.some((chain) => chain.isRareLoot) ||
        item?.sagas.some((saga) => saga.isRareLoot)
          ? 'Yes'
          : null,
    },
  ]
  if (!item)
    return resourceStatusDefinition({
      kicker: '',
      name: 'Item',
      facts,
      status: status ?? 'Item unavailable',
    })
  const detailKind = itemDetailKind(item)
  const statSection = itemStatSection(item, detailKind)
  const failedSetIndex = setQueries.findIndex((query) => query.error)
  const failedSetQuery = setQueries[failedSetIndex]
  const setStatus =
    status ??
    (failedSetQuery?.error ? (
      <ApiErrorNotice
        error={failedSetQuery.error}
        path={apiDetailPath('sets', setSlugs[failedSetIndex])}
        missingResourceName="set"
        onRetry={() => void failedSetQuery.refetch()}
      />
    ) : null)
  const matched = mergedMatchEvidence(
    [itemMatch, ...pickedMatches.values()].filter((match) => match !== null),
  )
  const enchantments = [
    ...itemEffectRows({
      item,
      effects: item.effects,
      itemMatch,
      hasBonusFilter: Boolean(matchParameters.bonus),
      itemName: item.name,
      modifiers: item.modifiers,
      onOpenItem,
    }),
    ...slotRows,
    ...setQueries.flatMap(({ data }) =>
      data ? setEffectRows(data, matched, onOpenItem, Boolean(matchParameters.bonus)) : [],
    ),
  ]
  const sources = itemSourceEntries(item, onOpenItem)
  const sections = [
    itemDetailSection({
      key: 'description',
      entries: item.description ? [item.description] : [],
      FullView: ItemDescriptionView,
      BriefView: ItemDescriptionBriefView,
    }),
    itemDetailSection({
      key: 'stats',
      entries:
        statSection.primaryStats.length ||
        statSection.extraStats.length ||
        statSection.damageReductionBypasses.length
          ? [statSection]
          : [],
      FullView: ItemStatsView,
    }),
    itemDetailSection({
      key: 'enchantments',
      entries: enchantments,
      FullView: EffectListFullView,
      BriefView: EffectListBriefView,
    }),
    itemDetailSection({
      key: 'clickies',
      heading: 'Clickies',
      entries: item.clickies,
      FullView: ItemClickiesView,
    }),
    itemDetailSection({
      key: 'sources',
      heading: 'Obtained from',
      entries: sources,
      FullView: ItemSourcesView,
      briefEntryLimit: 3,
    }),
    itemDetailSection({
      key: 'source-location',
      heading: 'Obtained from',
      entries: sources.length === 0 && item.dropLocation ? [item.dropLocation] : [],
      FullView: ItemDescriptionView,
    }),
    itemDetailSection({
      key: 'set-status',
      entries: setStatus ? [setStatus] : [],
      FullView: ResourceStatusView,
    }),
  ]
  const picks = craftingPickCosts(slotRows, socketPicks.picks)
  const lines = craftingCostTotals(
    picks.map((pick) => pick.alternatives[pick.index]?.recipes[0].costLines ?? []),
  )
  const craftEntry = { picks, lines, input: socketPicks, totalExpansion, onOpenItem }
  const pickSummary = `${picks.length} ${picks.length === 1 ? 'pick' : 'picks'}`
  sections.push(
    itemDetailSection({
      key: 'cost-to-craft',
      heading: 'Cost to craft',
      foldSummary: {
        open: pickSummary,
        closed: (
          <SeparatedFacts
            facts={[
              pickSummary,
              `${lines.length} ${lines.length === 1 ? 'ingredient' : 'ingredients'}`,
            ]}
          />
        ),
      },
      entries: picks.length ? [craftEntry] : [],
      FullView: CostToCraft,
    }),
  )
  const badges = (
    <>
      <NoteBadges notes={item.notes} />
      {item.isLegacy && (
        <span className="resources-chip" data-kind="legacy">
          Legacy
        </span>
      )}
      {item.sourcesBeyondQuests.some((source) => source.kind === 'craftingSystem') && (
        <span className="resources-chip" data-kind="craftable">
          Craftable
        </span>
      )}
    </>
  )
  const paneFooter = (
    <footer className="resources-detail-actions">
      {SOCKET_PICKS_NOTICES[socketPicks.kind] && (
        <p className="resources-detail-actions-note">{SOCKET_PICKS_NOTICES[socketPicks.kind]}</p>
      )}
      {socketPicks.kind === 'preview' && socketPicks.picks.size > 0 && (
        <button type="button" className="btn-ghost" onClick={socketPicks.clearAll}>
          Reset
        </button>
      )}
      <div className="resources-detail-action-buttons">
        <button type="button" className="btn-primary" disabled title="Compare list is coming later">
          Add to compare
        </button>
        <button
          type="button"
          className="btn-ghost"
          disabled
          title="Gear comparison is coming later"
        >
          Compare in Gear
        </button>
        <button type="button" className="btn-ghost" disabled title="Farm checklist is coming later">
          Add to farm list
        </button>
      </div>
      <p className="resources-detail-actions-note">These actions are coming later.</p>
    </footer>
  )
  return {
    kicker: item.type ? <SeparatedFacts facts={[item.equipmentSlot, item.type]} /> : item.category,
    name: item.name,
    wikiLink: { href: item.wikiUrl, pageName: item.name },
    titleId: DETAIL_TITLE_ID,
    badges,
    facts,
    sections,
    paneActions: <ItemHeaderActions name={item.name} />,
    paneFooter,
  }
}

export function ItemDetailCard(props: ItemDetailCardProps): JSX.Element {
  const definition = useItemDetailDefinition(props)
  return (
    <div
      className={`resources-detail-body${props.item && itemDetailKind(props.item) === 'weapon' ? ' resources-detail-body--weapon' : ''}`}
    >
      <SocketPicksContext value={props.socketPicks ?? EMPTY_SOCKET_PICKS_INPUT}>
        <StructuredDetailCard variant="pane" {...definition} />
      </SocketPicksContext>
    </div>
  )
}

export function ItemHoverCard(
  props: Omit<ItemDetailCardProps, 'socketPicks'> & {
    socketPicks?: Extract<SocketPicksInput, { kind: 'readonly' }>
  },
): JSX.Element {
  const definition = useItemDetailDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}
