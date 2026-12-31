import might from '../../queries/fixtures/set-might-of-the-abishai.json'
import nights from '../../queries/fixtures/set-the-epic-deserts-starless-nights.json'
import alluring from '../../queries/fixtures/augment-alluring-elocution.json'
import alluringSet from '../../queries/fixtures/set-alluring-elocution.json'
import abishai from '../../queries/fixtures/set-epic-might-of-the-abishai.json'
import seasons from '../../queries/fixtures/set-seasons-of-the-feywild.json'
import seasonSearch from '../../queries/fixtures/data-build-search-seasons.json'
import saltmarsh from '../../queries/fixtures/set-legendary-saltmarsh-explorer.json'
import dragon from '../../queries/fixtures/set-epic-soul-of-the-red-dragon.json'
import command from '../../queries/fixtures/data-build-search-command.json'
import diplomacy from '../../queries/fixtures/data-build-search-diplomacy.json'
import baphomet from '../../queries/fixtures/data-build-search-baphomet.json'
import insightful from '../../queries/fixtures/data-build-search-insightful.json'
import typed from '../../queries/fixtures/data-build-search-typed.json'
import docent from '../../queries/fixtures/item-docent-of-shadow-level-8.json'
import docentSearch from '../../queries/fixtures/data-build-search-docent.json'
import ringSearch from '../../queries/fixtures/data-build-search-ring-full.json'
import mixedSearch from '../../queries/fixtures/data-build-search-mixed.json'
import tierSearch from '../../queries/fixtures/data-build-search-tier.json'
import weaponSearch from '../../queries/fixtures/data-build-search-weapon.json'
import noteSearch from '../../queries/fixtures/data-build-search-note.json'
import costSearch from '../../queries/fixtures/data-build-search-cost.json'
import costItem from '../../queries/fixtures/item-epic-red-dragonscale-armor.json'
import randomSearch from '../../queries/fixtures/data-build-search-random.json'
import randomItem from '../../queries/fixtures/item-gem-of-many-facets.json'
import craftSearch from '../../queries/fixtures/data-build-search-craft.json'
import craftItem from '../../queries/fixtures/item-legendary-collective-sight.json'
import sourceSearch from '../../queries/fixtures/data-build-search-source.json'
import sourceItem from '../../queries/fixtures/item-prismatic-cloak-blue-level-26.json'
import foldSearch from '../../queries/fixtures/data-build-search-fold.json'
import { createCostLine } from '../../../../lib/costLine'
import {
  slugFromPathSegment,
  type ApiAugment,
  type ApiItemDetail,
  type ApiSetDetail,
  type ApiWeaponStats,
  type ApiItemMatch,
} from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import { describe, it, expect, expectTypeOf, beforeEach, afterEach, vi } from 'vitest'
import type { ComponentProps, ReactElement } from 'react'
import {
  act,
  fireEvent,
  waitFor,
  render as renderComponent,
  screen,
  cleanup,
  within,
  type RenderResult,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import capturedTwoSetItemResponse from '../../queries/fixtures/item-barbettes-bracers.json'
import capturedCaptainSetResponse from '../../queries/fixtures/set-captains-set.json'
import capturedDevilSetResponse from '../../queries/fixtures/set-the-devils-handiwork.json'
import pricedItemResponse from '../../queries/fixtures/item-barovian-handwraps.json'
import shiningReliquaryResponse from '../../queries/fixtures/item-shining-reliquary-longsword.json'
import { render } from '../../../../test/renderWithQueryClient'
import { HoverCardProvider } from '../../../../components'

import capturedWeaponResponse from '../../queries/fixtures/item-greatsword-of-the-fallen-age.json'
import capturedRapierResponse from '../../queries/fixtures/item-legendary-rapier-of-the-oozing-hunger.json'
import capturedRuneArmResponse from '../../queries/fixtures/item-blight-inferno.json'
import capturedArmorResponse from '../../queries/fixtures/item-beholder-plate-armor.json'
import capturedShieldResponse from '../../queries/fixtures/item-tower-shield-of-the-fallen-age.json'
import capturedRingResponse from '../../queries/fixtures/item-adversion.json'
import setTierMatch from '../../queries/fixtures/items-match-adversion-set-tier.json'
import capturedSetResponse from '../../queries/fixtures/set-adherent-of-the-mists-set-heroic.json'
import capturedNecklaceResponse from '../../queries/fixtures/item-stolen-necklace-level-25.json'
import capturedBracersResponse from '../../queries/fixtures/item-epic-ethereal-bracers.json'
import plagueWolfResponse from '../../queries/fixtures/feat-wild-shape-plague-wolf.json'
import rampartResponse from '../../queries/fixtures/item-epic-deaths-rampart.json'
import smallbladeResponse from '../../queries/fixtures/item-cutthroats-smallblade-level-8.json'
import { matchingFacts } from '../../../../test/matchingFacts'
import type { NoteKind } from '../../queries/notes'
import {
  toItem,
  toItemMatch,
  toAugmentSummary,
  type Item,
  type ItemSource,
  type LootQuest,
  itemSlotCollections,
} from '../../queries/items'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setDetailQueryOptions } from '../../queries/useItems'
import {
  GALLERY_SETS,
  GALLERY_FILLED_SOCKET_PICKS,
  GALLERY_CHOICE_SHAPES_ITEM,
  GALLERY_CHOICE_SHAPES,
  gallerySlug,
  galleryItemBySlug,
} from '../../dev/galleryItems'
import { GALLERY_SPECIMENS, type GalleryItemSpecimen } from '../../dev/gallerySpecimens'
import { GalleryQueryClient } from '../../dev/GalleryQueryClient'
import blue from '../../queries/fixtures/augments-picker-blue.json'
import escalation from '../../queries/fixtures/set-escalation.json'
import ethereal from '../../queries/fixtures/set-ethereal.json'
import { toSetDetail, type SetDetail } from '../../queries/sets'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'
import type { SocketPick, SocketPicksInput } from './socketPicks'

import * as itemDetailSections from './itemDetailSections'

const fieldStats: Record<string, string> = {
  '/material': 'Material',
  '/category': 'Category',
  '/race_required': 'Race',
  '/armor/armor_bonus': 'Armor bonus',
  '/armor/armor_type': 'Armor type',
  '/armor/shield_bonus': 'Shield bonus',
  '/armor/max_dex_bonus': 'Max Dex bonus',
  '/armor/damage_reduction': 'DR',
  '/armor/armor_check_penalty': 'Check penalty',
  '/armor/arcane_spell_failure': 'Spell failure',
  '/armor/adamantine_body': 'Adamantine body',
  '/armor/mithral_body': 'Mithral body',
  '/weapon/weapon_type': 'Type',
  '/weapon/handedness': 'Handedness',
  '/weapon/proficiency': 'Proficiency',
  '/weapon/attack_abilities/N': 'Attack mod',
  '/weapon/damage_abilities/N': 'Damage mod',
  '/weapon/damage': 'Damage',
  '/weapon/critical': 'Crit range',
}
const fieldTargets: Record<string, string> = {
  '/name': '.detail-card__name',
  '/slot': '.detail-card__facts',
  '/minimum_level': '.detail-card__fact:first-child',
  '/item_type': '.detail-card__kicker-row',
  '/enhancement_bonus': '[data-row-key^="item-enhancement-"]',
  '/description': '[data-section-key="description"]',
  '/drop_location': '[data-section-key="source-location"]',
  '/notes/N/text': '.detail-card__header .resources-note-marker',
  '/is_legacy': '[data-kind="legacy"]',
  '/is_minor_artifact': '.resources-chip',
  '/weapon/dr_bypass/N': '.detail-dr-bypass',
  '/sources/N/name': '.resources-item-source-title',
  '/sources/N/chest': '.resources-item-source-chest,.resources-item-source-descriptor',
  '/sources/N/loot_label': '.resources-item-source-raid,.resources-item-source-descriptor',
  '/sources/N/is_rare': '.resources-item-source-rare',
  '/sources/N/tier': '.resources-item-source-descriptor',
  '/sources/N/recipes/N/system': '.resources-item-source-title',
  '/quests/N/pack': '.resources-item-source-location',
  '/packs/N': '.resources-item-source-location,.resources-item-source-title',
}
function sourceKey(source: ApiItemDetail['sources'][number]): string {
  if (source.kind === 'saga') return `saga-${source.slug}-${source.tier}`
  if (source.kind === 'starter') return `starter-${source.character_level}`
  const kinds = {
    quest: 'quest',
    quest_chain: 'chain',
    adventure_pack: 'adventurePack',
    challenge: 'challengePack',
    crafting_system: 'craftingSystem',
    vendor: 'vendor',
    event: 'event',
  }
  return `${kinds[source.kind]}-${source.slug}`
}

function fieldHasMark(card: HTMLElement, item: Item, path: string, raw: ApiItemDetail): boolean {
  const key = path.replace(/\/\d+/g, '/N')
  const parts = path.split('/')
  const index = Number(parts[2])
  const marked = (selector: string): boolean =>
    [...card.querySelectorAll(selector)].some((element) => element.querySelector('mark'))
  switch (key) {
    case '/sources/N/name':
    case '/sources/N/price/N/name':
    case '/sources/N/recipes/N/cost/N/name':
    case '/sources/N/recipes/N/system':
    case '/sources/N/tier':
    case '/sources/N/chest':
    case '/sources/N/loot_label':
    case '/sources/N/is_rare':
    case '/quests/N/pack': {
      const source = raw.sources[index]
      const id = key === '/quests/N/pack' ? `quest-${item.quests[index].slug}` : sourceKey(source)
      const rows = [...card.querySelectorAll('.resources-item-source-row')].filter((row) => {
        const identity = row.querySelector('[data-source-key]')?.getAttribute('data-source-key')
        return (
          identity === id ||
          identity?.startsWith(id + '/price-') ||
          (source?.kind === 'adventure_pack' && identity?.startsWith(id + '-'))
        )
      })
      if (parts[3] === 'price' || parts[5] === 'cost') {
        const line =
          parts[3] === 'price'
            ? source.price[Number(parts[4])]
            : source.recipes![Number(parts[4])].cost[Number(parts[6])]
        return rows.some((row) =>
          [...row.querySelectorAll('.cost-line__name')].some(
            (node) => node.textContent === line.name && node.querySelector('mark'),
          ),
        )
      }
      return rows.some((row) =>
        [...row.querySelectorAll(fieldTargets[key])].some((element) =>
          element.querySelector('mark'),
        ),
      )
    }
    case '/packs/N':
      if (!item.quests.some((quest) => quest.pack) && !item.adventurePackDrops.length) return true
      break
    case '/crafting_slots/N/label':
    case '/crafting_slots/N/name':
      return marked(`[data-row-key="socket-${item.craftingSlots[index].sortOrder}"]`)
    case '/crafting_slots/N/crafting_system/name':
      return marked(`[data-row-key="slots-${item.craftingSlots[index].craftingSystem!.slug}"]`)
    case '/augment_sockets/N/label':
      return marked(`[data-row-key="socket-${item.augmentSockets[index].sortOrder}"]`)
    case '/random_effects/N/label':
      return marked(`[data-row-key="socket-${item.randomEffects[index].sortOrder}"]`)
    case '/effects/N/notes/N/text':
      return marked(
        `[data-row-key="effect-${item.effects[index].slug}-${index}"] .resources-note-marker`,
      )
    case '/clickies/N/name':
      return marked(`.resources-clicky-row:nth-child(${index + 1}) .resources-clicky-name`)
    case '/clickies/N/description':
      return marked(`.resources-clicky-row:nth-child(${index + 1}) .resources-bonus-description`)
    case '/armor/armor_type':
      if (item.armorStats?.armorType === item.type) return marked('.detail-card__kicker-row')
      break
    case '/category':
      if (!item.type) return marked('.detail-card__kicker-row')
      break
  }
  if (fieldStats[key])
    return [...card.querySelectorAll('.detail-extras__entry,.detail-fact-grid__cell')].some(
      (stat) =>
        stat.firstElementChild?.textContent === fieldStats[key] && stat.querySelector('mark'),
    )
  return !!fieldTargets[key] && marked(fieldTargets[key])
}

const cardCaptures = import.meta.glob<{ items: (ApiItemDetail & { matched: ApiItemMatch })[] }>(
  '../../queries/fixtures/data-build-search-card-*.json',
  { eager: true, import: 'default' },
)
const cases = [
  ...Object.entries(cardCaptures).map(([name, page]) => {
    if (page.items.length !== 1) throw new Error(`Expected one item in ${name}`)
    return page.items[0]
  }),
  ...ringSearch.items,
  ...[command, diplomacy, insightful, typed, baphomet, seasonSearch].flatMap(
    (page) => page.items as unknown as (ApiItemDetail & { matched: ApiItemMatch })[],
  ),
  ...[
    [tierSearch, capturedRingResponse],
    [weaponSearch, pricedItemResponse],
    [costSearch, costItem],
    [sourceSearch, sourceItem],
    [foldSearch, capturedRuneArmResponse],
    [noteSearch, smallbladeResponse],
    [craftSearch, craftItem],
  ].map(([page, detail]) => {
    if (!('items' in page) || !('slug' in detail) || page.items[0].slug !== detail.slug)
      throw new Error('Unpaired item match')
    return { ...detail, matched: page.items[0].matched }
  }),
]
describe.each([
  ['pane', ItemDetailCard],
  ['hover', ItemHoverCard],
] as const)('search evidence in %s', (variant, Card) => {
  it.each(cases)('accounts for every served match on $slug', (raw) => {
    const detail = apiFixture(raw) as unknown as ApiItemDetail
    const item = toItem(detail)
    const match = toItemMatch(apiFixture(raw.matched) as unknown as ApiItemMatch)!
    const sets = [
      seasons,
      alluringSet,
      abishai,
      might,
      nights,
      saltmarsh,
      dragon,
      capturedSetResponse,
    ].map((set) => toSetDetail(apiFixture(set) as ApiSetDetail))
    const picks = new Map<string, SocketPick>()
    if (item.slug === 'gem-of-many-facets') {
      const slot = item.randomEffects[0]
      const position = slot.options.findIndex((option) =>
        option.sets.some((set) => set.slug === abishai.slug),
      )
      picks.set(`socket-${slot.sortOrder}`, {
        kind: 'option',
        position,
        recipePosition: 0,
        option: slot.options[position],
      })
    }
    if (item.slug === 'bittersnow' && match.search?.words.includes('alluring'))
      picks.set(`socket-${item.augmentSockets[0].sortOrder}`, {
        kind: 'augment',
        recipePosition: 0,
        augment: toAugmentSummary(apiFixture(alluring) as ApiAugment),
      })
    const { container: card, rerender } = renderWithSets(
      <Card item={item} itemMatch={match} />,
      sets,
    )
    const missing: string[] = []
    const line = (key: string): Element | null => card.querySelector(`[data-row-key="${key}"]`)
    function check(key: string): void {
      if (!line(key)?.querySelector('mark')) missing.push(key)
    }
    for (const fold of card.querySelectorAll('.fold__control'))
      if (/match/i.test(fold.textContent!)) fireEvent.click(fold)
    for (const path of match.search?.fields ?? [])
      if (!fieldHasMark(card, item, path, detail)) missing.push(path)
    for (const evidence of [match, match.search]) {
      if (!evidence) continue
      for (const position of evidence.effects)
        check(`effect-${item.effects[position].slug}-${position}`)
      for (const collection of ['augmentSockets', 'craftingSlots', 'randomEffects'] as const)
        for (const slot of evidence[collection]) {
          const key = `socket-${slot.sortOrder}`
          if (!line(key)?.querySelector('.resources-socket-description mark'))
            missing.push(collection + '/' + key)
        }
      for (const set of evidence.sets) {
        const key = `set-${set.slug}`
        if (!evidence.setTiers.some((tier) => tier.setSlug === set.slug)) check(key)
      }
      for (const tier of evidence.setTiers) {
        const heading = line(`set-${tier.setSlug}`)!
        if (heading.getAttribute('aria-expanded') !== 'true') {
          if (!heading.textContent?.includes('Contains a match'))
            missing.push(`closed ${tier.setSlug}`)
          fireEvent.click(heading)
        }
        const effects = sets
          .find((set) => set.slug === tier.setSlug)!
          .tiers.find((entry) => entry.equippedCount === tier.tier)!.effects
        for (const pos of tier.effects)
          check(`set-${tier.setSlug}-tier-${tier.tier}-effect-${effects[pos].slug}-${pos}`)
      }
    }
    if (picks.size) {
      rerender(<Card item={item} itemMatch={match} socketPicks={{ kind: 'readonly', picks }} />)
      for (const [key, pick] of picks) {
        const choice = pick.kind === 'augment' ? pick.augment : pick.option
        check(key)
        check(key + '/set-0')
        check('set-' + choice.sets[0].slug)
      }
    }
    expect(missing, `${variant} ${item.slug} ${match.search?.words.join(' ')}`).toEqual([])
  })
  it.each([command, diplomacy, baphomet])(
    'marks the absent name beside its link on $items.0.name',
    (page) => {
      const row = page.items[0]
      const item = toItem(apiFixture(row) as unknown as ApiItemDetail)
      const match = toItemMatch(apiFixture(row.matched) as unknown as ApiItemMatch)!
      const { container } = render(<Card item={item} itemMatch={match} />)
      const reason = match.reasons.find((reason) => reason.source.kind === 'effect')!
      if (reason.source.kind !== 'effect') throw new Error('Expected an effect')
      const effect = item.effects[reason.source.position]
      const cell = container.querySelector(
        `[data-row-key="effect-${effect.slug}-${effect.sortOrder}"] .resources-effect-name`,
      )!
      expect(cell.textContent).toBe(`${effect.name}: ${reason.matchingNames.join(', ')}`)
      expect(cell.querySelector('mark')).toHaveTextContent(reason.matchingNames[0])
      expect(cell.querySelector('.resources-hover-anchor')?.textContent).toBe(effect.name)
    },
  )
  it.each([insightful, typed])('marks the short type and the stat for $items.0.name', (page) => {
    const row = page.items[0]
    const item = toItem(apiFixture(row) as unknown as ApiItemDetail)
    const { container } = render(
      <Card
        item={item}
        itemMatch={toItemMatch(apiFixture(row.matched) as unknown as ApiItemMatch)}
      />,
    )
    const effect = item.effects[0]
    const line = container.querySelector(
      `[data-row-key="effect-${effect.slug}-${effect.sortOrder}"]`,
    )!
    expect(line.querySelector('.resources-effect-name mark')).toHaveTextContent(effect.name)
    expect(line.querySelector('.resources-effect-type mark')).toHaveTextContent(effect.bonusType!)
  })
  it.each(ringSearch.items)('shows all matching effects and compatible choices on $name', (row) => {
    const item = toItem(apiFixture(row) as unknown as ApiItemDetail)
    const match = toItemMatch(apiFixture(row.matched) as ApiItemMatch)!
    const { container } = render(<Card item={item} itemMatch={match} />)
    const search = row.matched.search
    expect(container.querySelector('.detail-card__facts mark')).toHaveTextContent(row.slot)
    if (search.fields.includes('/description'))
      expect(container.querySelector('.resources-detail-description mark')).toBeInTheDocument()
    for (const [index, effect] of item.effects.entries()) {
      const element = container.querySelector(
        `[data-row-key="effect-${effect.slug}-${effect.sortOrder}"]`,
      )!
      expect(!!element.querySelector('mark')).toBe(search.effects.includes(index))
    }
    for (const slot of [...search.augment_sockets, ...search.crafting_slots]) {
      const element = container.querySelector(`[data-row-key="socket-${slot.sort_order}"]`)
      expect(element?.querySelector('mark')).not.toBeNull()
      expect(element).toHaveTextContent(`can take ${slot.first.name}`)
      if (slot.count > 1) expect(element).toHaveTextContent(`and ${slot.count - 1} more`)
    }
  })
  it('marks the same word once when both search and filter match', () => {
    const row = mixedSearch.items[0]
    const item = toItem(
      apiFixture(
        ringSearch.items.find((item) => item.slug === row.slug)!,
      ) as unknown as ApiItemDetail,
    )
    const { container } = render(
      <Card item={item} itemMatch={toItemMatch(apiFixture(row.matched) as ApiItemMatch)} />,
    )
    expect(
      container.querySelectorAll('[data-row-key^="effect-"] .resources-effect-name mark'),
    ).toHaveLength(1)
  })
  it.each([
    [randomItem, randomSearch],
    [craftItem, craftSearch],
  ] as const)('marks available options once and clears unrelated picks on %s', (detail, page) => {
    const item = toItem(apiFixture(detail) as unknown as ApiItemDetail)
    const match = toItemMatch(apiFixture(page.items[0].matched) as unknown as ApiItemMatch)!
    const { container, rerender } = render(<Card item={item} itemMatch={match} />)
    const slots = [...match.search!.randomEffects, ...match.search!.craftingSlots]
    expect(slots.length).toBeGreaterThan(0)
    for (const slot of slots) {
      const element = container.querySelector(`[data-row-key="socket-${slot.sortOrder}"]`)!
      expect(element?.querySelector('mark')).not.toBeNull()
      expect(element.textContent!.split(slot.first.name)).toHaveLength(2)
    }
    const slot = slots[0]
    const options = [...item.randomEffects, ...item.craftingSlots].find(
      (row) => row.sortOrder === slot.sortOrder,
    )!.options
    const first = slot.first
    if (first.kind !== 'option') throw new Error('Expected a fixed option')
    const position = options.findIndex((_, index) => index !== first.position)
    const key = `socket-${slot.sortOrder}`
    if (position >= 0 && slot.count === 1) {
      const pick: SocketPick = {
        kind: 'option',
        position,
        option: options[position],
        recipePosition: 0,
      }
      rerender(
        <Card
          item={item}
          itemMatch={match}
          socketPicks={{ kind: 'readonly', picks: new Map([[key, pick]]) }}
        />,
      )
      expect(container.querySelector(`[data-row-key="${key}"]`)?.querySelector('mark')).toBeNull()
    }
  })
  it('points to collapsed matching tiers and uses each equipped count and position', () => {
    const match = toItemMatch(apiFixture(tierSearch.items[0].matched) as ApiItemMatch)!
    const set = toSetDetail(capturedSet as ApiSetDetail)
    const { container } = renderWithSets(
      <Card item={toItem(capturedRing as ApiItemDetail)} itemMatch={match} />,
      [set],
    )
    const heading = container.querySelector(`[data-row-key="set-${set.slug}"]`)!
    expect(heading).toHaveTextContent('Contains a match')
    fireEvent.click(heading)
    for (const tier of set.tiers)
      for (const [index, effect] of tier.effects.entries()) {
        const row = container.querySelector(
          `[data-row-key="set-${set.slug}-tier-${tier.equippedCount}-effect-${effect.slug}-${effect.sortOrder}"]`,
        )!
        expect(!!row.querySelector('mark')).toBe(
          tierSearch.items[0].matched.search.set_tiers.some(
            (hit) =>
              hit.set_slug === set.slug &&
              hit.tier === tier.equippedCount &&
              hit.effects.includes(index),
          ),
        )
      }
  })
  it('exposes matching unprinted figures and requirements only during search', () => {
    const item = toItem(apiFixture(docent) as ApiItemDetail)
    const { container, rerender } = render(
      <Card
        item={item}
        itemMatch={toItemMatch(apiFixture(docentSearch.items[0].matched) as ApiItemMatch)}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /More details.*Matches your search/ }))
    const extras = container.querySelector('.detail-extras')!
    expect(extras).toHaveTextContent(`Adamantine body${docent.armor.adamantine_body}`)
    expect(extras).toHaveTextContent(docent.race_required)
    const level = container.querySelector('.detail-card__fact mark')
    expect(level).toHaveTextContent(String(docent.minimum_level))
    expect(level?.parentElement).not.toHaveAttribute('title')
    expect(extras.querySelectorAll('mark')).toHaveLength(2)
    rerender(<Card item={item} />)
    expect(container).not.toHaveTextContent('Adamantine body')
  })
  it('marks the title, ability hints, extra stats, linked source and cost', () => {
    const { container } = render(
      <Card
        item={toItem(pricedItem as ApiItemDetail)}
        itemMatch={toItemMatch(apiFixture(weaponSearch.items[0].matched) as ApiItemMatch)}
      />,
    )
    for (const selector of [
      '.detail-card__name',
      '.resources-item-source-title',
      '.cost-line__name',
    ])
      expect(container.querySelector(selector + ' mark'), selector).toBeInTheDocument()
    expect(container.querySelector('.detail-fact-grid__value[title] mark')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /More details.*Matches your search/ }))
    expect(container.querySelector('.detail-extras mark')).toHaveTextContent(pricedItem.material)
  })
  it('exposes hidden enchantments, source entries and folded costs', () => {
    const { container, rerender } = render(
      <Card
        item={toItem(capturedRuneArm as ApiItemDetail)}
        itemMatch={toItemMatch(apiFixture(foldSearch.items[0].matched) as ApiItemMatch)}
      />,
    )
    if (variant === 'hover')
      fireEvent.click(screen.getByRole('button', { name: /more.*Contains a match/ }))
    expect(container.querySelector('.ledger-row:has(mark)')).toHaveTextContent(
      capturedRuneArm.effects[5].name,
    )
    rerender(
      <Card
        item={toItem(apiFixture(sourceItem) as ApiItemDetail)}
        itemMatch={toItemMatch(apiFixture(sourceSearch.items[0].matched) as ApiItemMatch)}
      />,
    )
    expect(container.querySelector('.resources-item-source-title mark')).toBeInTheDocument()
    rerender(
      <Card
        item={toItem(apiFixture(costItem) as ApiItemDetail)}
        itemMatch={toItemMatch(apiFixture(costSearch.items[0].matched) as ApiItemMatch)}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /Show.*Matches your search/ }))
    expect(container.querySelector('.cost-line__name mark')).toBeInTheDocument()
  })
  it('marks a note marker and the original hint text', async () => {
    const { container } = render(
      <HoverCardProvider>
        <Card
          item={toItem(apiFixture(smallbladeResponse) as ApiItemDetail)}
          itemMatch={toItemMatch(apiFixture(noteSearch.items[0].matched) as ApiItemMatch)}
        />
      </HoverCardProvider>,
    )
    const marker = container.querySelector('.resources-note-marker')!
    expect(marker.querySelector('mark')).toBeInTheDocument()
    fireEvent.click(marker)
    const hint = await screen.findByRole('tooltip')
    expect(hint).toHaveTextContent(smallbladeResponse.notes[0].text)
    expect(hint.querySelector('mark')).toBeInTheDocument()
  })
})
it('accepts only read-only picks on item hover cards', () => {
  expectTypeOf<ComponentProps<typeof ItemHoverCard>['socketPicks']>().toEqualTypeOf<
    Extract<SocketPicksInput, { kind: 'readonly' }> | undefined
  >()
})

const capturedTwoSetItem = apiFixture(capturedTwoSetItemResponse)
const capturedCaptainSet = apiFixture(capturedCaptainSetResponse)
const capturedDevilSet = apiFixture(capturedDevilSetResponse)
const pricedItem = apiFixture(pricedItemResponse)
const pricedItems = [pricedItem, apiFixture(shiningReliquaryResponse)]
const capturedWeapon = apiFixture(capturedWeaponResponse)
const capturedRuneArm = apiFixture(capturedRuneArmResponse)
const capturedArmor = apiFixture(capturedArmorResponse)
const capturedShield = apiFixture(capturedShieldResponse)
const capturedRing = apiFixture(capturedRingResponse)
const capturedSet = apiFixture(capturedSetResponse)
const capturedNecklace = apiFixture(capturedNecklaceResponse)
const capturedBracers = apiFixture(capturedBracersResponse)
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
function renderWithSets(card: ReactElement, sets: readonly SetDetail[]): RenderResult {
  const client = new QueryClient()
  for (const set of sets) client.setQueryData(setDetailQueryOptions(set.slug).queryKey, set)
  return renderComponent(card, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
}
const plainItem: Item = {
  notes: [],
  slug: slugFromPathSegment('test-42')!,
  name: 'Voice of the Master',
  equipmentSlot: 'Trinket',
  category: 'Trinket',
  type: null,
  minimumLevel: 5,
  enhancementBonus: null,
  material: null,
  requiredRace: null,
  description: null,
  dropLocation: null,
  sets: [],
  canAcceptSentience: false,
  isMinorArtifact: false,
  wikiUrl: null,
  isLegacy: false,
  weaponStats: null,
  armorStats: null,
  ...itemSlotCollections([]),
  modifiers: [],
  effects: [],
  clickies: [],
  quests: [],
  questChains: [],
  sagas: [],
  adventurePackDrops: [],
  sourcesBeyondQuests: [],
}
function quest(overrides: Partial<LootQuest> = {}): LootQuest {
  return {
    slug: slugFromPathSegment('test-7')!,
    name: "Delera's Tomb",
    patron: null,
    pack: null,
    level: 8,
    epicLevel: null,
    isRaid: false,
    isRareLoot: false,
    isFreeToPlay: false,
    rewardLabel: null,
    raidLabel: null,
    chests: [],
    ...overrides,
  }
}
function itemSource(overrides: Partial<ItemSource> = {}): ItemSource {
  return {
    kind: 'craftingSystem',
    lootLabel: 'Crafted at',
    slug: slugFromPathSegment('test-32')!,
    key: 'craftingSystem-test-32',
    name: 'Thunder-Forged',
    vendorLocation: null,
    price: [],
    recipes: [],
    noRecipeReason: null,
    chest: null,
    characterLevel: null,
    isRareLoot: false,
    wikiUrl: 'https://ddowiki.com/page/Thunder-Forged',
    ...overrides,
  }
}
function packDrop(overrides: Partial<ItemSource> = {}): ItemSource {
  return itemSource({
    kind: 'adventurePack',
    lootLabel: 'Anywhere in the pack',
    slug: slugFromPathSegment('test-25')!,
    key: 'adventurePack-test-25',
    name: 'The Isle of Dread',
    chest: 'any legendary chest',
    wikiUrl: 'https://ddowiki.com/page/The_Isle_of_Dread',
    ...overrides,
  })
}
function renderItemDetailCard(item: Item): RenderResult {
  return render(<ItemDetailCard item={item} />)
}
function toCapturedItem(apiItem: unknown): Item {
  return toItem(apiItem as ApiItemDetail)
}
function weaponItem(weaponOverrides: Partial<ApiWeaponStats> = {}): Item {
  return toItem({
    ...(capturedWeapon as unknown as ApiItemDetail),
    weapon: {
      ...(capturedWeapon.weapon as ApiWeaponStats),
      ...weaponOverrides,
    },
  })
}
function detailStatText(container: HTMLElement): Array<string | null> {
  return Array.from(
    container.querySelectorAll('.detail-fact-grid__cell, .detail-extras__entry'),
  ).map((stat) => stat.textContent)
}
describe('ItemDetailCard details', () => {
  it('shows several abilities as comma-joined abbreviations identically in pane and hover', () => {
    const item = toCapturedItem(apiFixture(capturedRapierResponse))
    const abbreviationByAbility: Record<string, string> = {
      Strength: 'STR',
      Dexterity: 'DEX',
      Constitution: 'CON',
      Intelligence: 'INT',
      Wisdom: 'WIS',
      Charisma: 'CHA',
    }
    const { container, rerender } = renderItemDetailCard(item)
    for (const [label, abilities] of [
      ['Attack mod', capturedRapierResponse.weapon.attack_abilities],
      ['Damage mod', capturedRapierResponse.weapon.damage_abilities],
    ] as const) {
      const cell = Array.from(container.querySelectorAll('.detail-fact-grid__cell')).find((cell) =>
        cell.textContent?.startsWith(label),
      )
      expect(cell).toHaveTextContent(
        label + abilities.map((ability) => abbreviationByAbility[ability]).join(', '),
      )
      expect(cell?.querySelector('[title]')).toHaveAttribute('title', abilities.join(', '))
    }
    const paneStats = detailStatText(container)
    rerender(<ItemHoverCard item={item} />)
    expect(detailStatText(container)).toEqual(paneStats)
  })
  it('shows mapped weapon modifiers as hinted facts and keeps DR bypass visible outside extras', async () => {
    const item = weaponItem()
    const { container } = renderItemDetailCard(item)
    expect(item.weaponStats).toMatchObject({
      attackAbilities: ['Strength'],
      damageAbilities: ['Strength'],
    })
    expect(detailStatText(container).slice(0, 5)).toEqual([
      'Damage1.6[2d6]+5',
      'Crit range19–20',
      'Crit multiplier×2',
      'Attack modSTR',
      'Damage modSTR',
    ])
    expect(screen.getAllByText('STR', { selector: '[title="Strength"]' })).toHaveLength(2)
    const bypass = container.querySelector('.detail-dr-bypass')
    expect(bypass).toHaveTextContent('DR bypassChaotic, Evil, Good, Lawful, Magic, Slash')
    expect(container.querySelector('.detail-extras')).toBeNull()
    const toggle = screen.getByRole('button', { name: 'More details' })
    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Show less' })).toBeInTheDocument()
    expect(container.querySelector('.detail-extras')).not.toHaveTextContent('DR bypass')
    expect(container.querySelector('.detail-extras')).not.toHaveTextContent('Enhancement')
    expect(container.querySelector('.detail-fact-grid')).not.toHaveTextContent('Enhancement')
  })
  it('omits empty modifiers and shows distinct ability abbreviations with their full-name hints', () => {
    const { container, rerender } = renderItemDetailCard(
      weaponItem({ attack_abilities: [], damage_abilities: [] }),
    )
    expect(detailStatText(container)).toEqual([
      'Damage1.6[2d6]+5',
      'Crit range19–20',
      'Crit multiplier×2',
    ])
    rerender(
      <ItemDetailCard
        item={weaponItem({ attack_abilities: ['Dexterity'], damage_abilities: ['Intelligence'] })}
      />,
    )
    expect(container.querySelector('[title="Dexterity"]')).toHaveTextContent('DEX')
    expect(container.querySelector('[title="Intelligence"]')).toHaveTextContent('INT')
  })
  it('keeps an unfamiliar ability name visible instead of dropping its fact', () => {
    const { container } = renderItemDetailCard(
      weaponItem({ attack_abilities: ['Unfamiliar ability'], damage_abilities: [] }),
    )
    expect(container.querySelector('[title="Unfamiliar ability"]')).toHaveTextContent(
      'Unfamiliar ability',
    )
  })
  it('keeps a weapon’s primary rows above one toggle and reveals its attributes and extras', async () => {
    const { container } = renderItemDetailCard(weaponItem())
    expect(detailStatText(container)).toEqual([
      'Damage1.6[2d6]+5',
      'Crit range19–20',
      'Crit multiplier×2',
      'Attack modSTR',
      'Damage modSTR',
    ])
    expect(container.querySelectorAll('.detail-fact-grid__cell')).toHaveLength(5)
    expect(container.querySelector('.detail-extras')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Weapon' })).toBeNull()
    expect(container.querySelector('.resources-kv-grid')).toBeNull()
    expect(screen.queryByText('Material')).toBeNull()
    const button = screen.getByRole('button', { name: 'More details' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button.closest('.fold__line')!.previousElementSibling).toHaveClass('detail-dr-bypass')
    expect(
      container
        .querySelector('.resources-detail-description')!
        .compareDocumentPosition(container.querySelector('.detail-stats')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      container
        .querySelector('.detail-stats')!
        .compareDocumentPosition(container.querySelector('.resources-effect-ledger')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    await userEvent.click(button)
    expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(detailStatText(container)).toEqual([
      'Damage1.6[2d6]+5',
      'Crit range19–20',
      'Crit multiplier×2',
      'Attack modSTR',
      'Damage modSTR',
      'TypeGreat Sword',
      'ProficiencyMartial',
      'HandednessTwo-handed',
      'MaterialSteel',
    ])
    expect(container.querySelector('.detail-extras')).not.toBeNull()
    expect(container.querySelectorAll('.detail-extras__entry')).toHaveLength(4)
    expect(button.closest('.fold__line')!.nextElementSibling!.firstElementChild).toHaveClass(
      'detail-extras',
    )
    expect(container.querySelector('.detail-extras')).not.toHaveTextContent('Enhancement')
    expect(screen.getAllByText('Material')).toHaveLength(1)
    expect(screen.queryByText('Damage type')).toBeNull()
    const values = Array.from(
      container.querySelectorAll('.detail-fact-grid__value, .detail-extras__value'),
    )
    expect(values.slice(0, 3).every((value) => value.classList.contains('num'))).toBe(true)
    expect(values.slice(3).every((value) => !value.classList.contains('num'))).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Show less' }))
    expect(screen.queryByText('Proficiency')).toBeNull()
    expect(detailStatText(container)).toHaveLength(5)
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })
  it('keeps an armor’s bonuses visible and reveals its remaining stats', async () => {
    const { container } = renderItemDetailCard(toCapturedItem(capturedArmor))
    expect(container.querySelector('.resources-kv-grid')).toBeNull()
    expect(container.querySelector('.resources-stat-list')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Armor' })).toBeNull()
    expect(detailStatText(container)).toEqual(['Armor bonus16', 'Max Dex bonus1'])
    expect(container.querySelectorAll('.detail-fact-grid__cell')).toHaveLength(2)
    expect(screen.getByText('Gear slot')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'More details' }))
    expect(detailStatText(container)).toEqual([
      'Armor bonus16',
      'Max Dex bonus1',
      'Spell failure35%',
      'Check penalty-5',
      'MaterialMagesteel',
    ])
    expect(screen.queryByText('Shield bonus')).toBeNull()
    expect(screen.queryByText('Damage reduction')).toBeNull()
    expect(screen.getByText('Spell failure')).toHaveAttribute('title', 'Arcane spell failure')
    expect(screen.getByText('Check penalty')).toHaveAttribute('title', 'Armor check penalty')
    const values = Array.from(
      container.querySelectorAll('.detail-fact-grid__value, .detail-extras__value'),
    )
    expect(values.map((value) => value.classList.contains('num'))).toEqual([
      true,
      true,
      true,
      true,
      false,
    ])
    expect(screen.getByText('Obtained from')).toBeInTheDocument()
  })
  it('reveals damage reduction only when the API supplies it', async () => {
    const item = toCapturedItem({
      ...capturedArmor,
      armor: { ...capturedArmor.armor, damage_reduction: 5 },
    })
    const { container } = renderItemDetailCard(item)
    await userEvent.click(screen.getByRole('button', { name: 'More details' }))
    expect(detailStatText(container)).toContain('DR5')
    expect(screen.getByText('DR')).toHaveAttribute('title', 'Damage reduction')
  })
  it('keeps an unsplittable critical in one row and omits blank stats', async () => {
    const { container } = renderItemDetailCard(
      weaponItem({
        base_dice_count: null,
        base_dice_sides: null,
        critical_threat_range: null,
        critical_multiplier: null,
        damage: '  ',
        critical: 'special critical',
        dr_bypass: [],
      }),
    )
    expect(detailStatText(container)).toEqual([
      'Criticalspecial critical',
      'Attack modSTR',
      'Damage modSTR',
    ])
    await userEvent.click(screen.getByRole('button', { name: 'More details' }))
    expect(screen.queryByText('DR bypass')).toBeNull()
  })
  it('uses numeric dice, bonus and threat range in place of descriptive strings', () => {
    const { container } = renderItemDetailCard(
      weaponItem({
        base_dice_bonus: 5,
        damage_multiplier: 1.6,
        critical_threat_range: 6,
        critical: 'unparseable',
      }),
    )
    expect(detailStatText(container)).toEqual([
      'Damage1.6[2d6]+10',
      'Crit range15–20',
      'Crit multiplier×2',
      'Attack modSTR',
      'Damage modSTR',
    ])
  })
  it('adds the enhancement bonus to the dice and drops a unit multiplier', () => {
    const { container } = renderItemDetailCard(
      weaponItem({
        base_dice_bonus: 0,
        damage_multiplier: 1,
        critical_threat_range: 1,
        critical_multiplier: 4,
      }),
    )
    expect(detailStatText(container)).toEqual([
      'Damage2d6+5',
      'Crit range20',
      'Crit multiplier×4',
      'Attack modSTR',
      'Damage modSTR',
    ])
  })
  it('falls back to the critical string when numeric critical fields are null', () => {
    const { container } = renderItemDetailCard(
      weaponItem({
        base_dice_count: null,
        base_dice_sides: null,
        critical_threat_range: null,
        critical_multiplier: null,
        critical: '18-20/x3',
      }),
    )
    expect(detailStatText(container)).toEqual([
      'Crit range18–20',
      'Crit multiplier×3',
      'Attack modSTR',
      'Damage modSTR',
    ])
  })
  it('shows a rune arm’s extras after expanding without an empty primary grid', async () => {
    const item = toCapturedItem(capturedRuneArm)
    const { container, rerender } = renderItemDetailCard(item)
    expect(detailStatText(container)).toEqual([])
    expect(container.querySelector('.detail-fact-grid')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'More details' }))
    expect(detailStatText(container)).toEqual([
      'TypeRune Arm',
      'HandednessOff-hand',
      'MaterialForce',
    ])
    rerender(<></>)
    rerender(<ItemHoverCard item={item} />)
    expect(detailStatText(container)).toEqual([])
    expect(container.querySelector('.detail-fact-grid')).toBeNull()
    expect(screen.getByRole('button', { name: 'More details' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })
  it('names the gear slot and the item type above the name in both cards', () => {
    const item = toCapturedItem(capturedWeapon)
    for (const Card of [ItemDetailCard, ItemHoverCard]) {
      const { container, unmount } = render(<Card item={item} />)
      const kicker = container.querySelector<HTMLElement>('.detail-card__kicker-row')!
      expect(item.type).toBeTruthy()
      expect(
        within(kicker).getByText(matchingFacts(item.equipmentSlot, item.type!)),
      ).toBeInTheDocument()
      unmount()
    }
  })
  it('shows only a toggle for a ring with an attribute row', async () => {
    const { container } = renderItemDetailCard(toCapturedItem(capturedRing))
    expect(container.querySelector('.detail-card__header .section-label')).toHaveTextContent(
      'Jewelry',
    )
    expect(detailStatText(container)).toEqual([])
    expect(container.querySelector('.detail-fact-grid')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'More details' }))
    expect(detailStatText(container)).toEqual(['MaterialSteel'])
  })
  it('shows a ring’s enhancement only in the effect table and keeps material in extras', async () => {
    const item = toCapturedItem({ ...capturedRing, enhancement_bonus: 2 })
    const { container } = renderItemDetailCard(item)
    expect(detailStatText(container)).toEqual([])
    expect(container.querySelectorAll('.detail-fact-grid__cell')).toHaveLength(0)
    expect(container.querySelector('.resources-effect-ledger .ledger-row')).toHaveTextContent(
      'Enhancement BonusEnhancement+2',
    )
    await userEvent.click(screen.getByRole('button', { name: 'More details' }))
    expect(detailStatText(container)).toEqual(['MaterialSteel'])
  })
  it('omits a zero enhancement from the effect table', () => {
    const item = toCapturedItem({ ...capturedRing, enhancement_bonus: 0 })
    const { container } = renderItemDetailCard(item)
    expect(detailStatText(container)).toEqual([])
    expect(screen.queryByRole('row', { name: /Enhancement Bonus/ })).toBeNull()
  })
  it('keeps every title fact in order and marks missing values consistently', () => {
    const { container, rerender } = renderItemDetailCard({
      ...plainItem,
      minimumLevel: null,
      equipmentSlot: '',
    })
    const header = container.querySelector('.detail-card__header')!
    const facts = Array.from(header.querySelectorAll('.detail-card__fact'))
    expect(facts.map((fact) => fact.querySelector('.section-label')?.textContent)).toEqual([
      'ML',
      'Gear slot',
      'Raid',
      'Rare',
    ])
    expect(facts.map((fact) => fact.lastElementChild?.textContent)).toEqual(Array(4).fill('—'))
    expect(facts.every((fact) => fact.querySelector('.detail-card__fact-empty'))).toBe(true)
    expect(header.nextElementSibling).toHaveClass('detail-card__body')
    rerender(<ItemDetailCard item={plainItem} />)
    expect(facts.map((fact) => fact.lastElementChild?.textContent)).toEqual([
      '5',
      'Trinket',
      '—',
      '—',
    ])
    rerender(
      <ItemDetailCard item={{ ...plainItem, minimumLevel: 0, equipmentSlot: '  ', sets: [] }} />,
    )
    expect(facts.map((fact) => fact.lastElementChild?.textContent)).toEqual(['0', '—', '—', '—'])
  })
  it('keeps the folded set band after hover enchantments across the five-row cap', async () => {
    const item = toCapturedItem({ ...capturedRing, enhancement_bonus: 2 })
    const setDetail = toSetDetail(capturedSet as ApiSetDetail)
    const { container, rerender } = renderWithSets(
      <HoverCardProvider>
        <ItemHoverCard item={item} />
      </HoverCardProvider>,
      [setDetail],
    )
    const enchantments = container.querySelector('[data-section-key="enchantments"]')!
    expect(
      enchantments.querySelectorAll(
        '.ledger-row:not([data-row-key^="socket-"], .ledger-row--heading, .ledger-row--subheading)',
      ),
    ).toHaveLength(5)
    const setBand = within(enchantments as HTMLElement).getByRole('row', {
      name: /Adherent of the Mists/,
    })
    expect(setBand).toHaveAttribute('aria-expanded', 'false')
    expect(setBand).toHaveTextContent(
      `${capturedSet.tiers.reduce((count, tier) => count + tier.effects.length, 0)} bonuses`,
    )
    expect(enchantments.querySelector('.ledger-header-row')).toBeNull()
    expect(enchantments.querySelector('.ledger-row--subheading')).toHaveTextContent(
      'Augment sockets',
    )
    expect(enchantments.querySelector('.fold__control')).toBeNull()
    await userEvent.click(setBand)
    expect(setBand).toHaveAttribute('aria-expanded', 'true')
    expect(
      enchantments.querySelector('.ledger-row--subheading[data-row-key^="set-"]'),
    ).toHaveTextContent('5 pieces')
    setBand.focus()
    await userEvent.keyboard(' ')
    expect(setBand).toHaveAttribute('aria-expanded', 'false')
    const sixRowItem = toCapturedItem({
      ...capturedRing,
      enhancement_bonus: 2,
      effects: [...capturedRing.effects, capturedWeapon.effects[0]],
    })
    rerender(
      <HoverCardProvider>
        <ItemHoverCard item={sixRowItem} />
      </HoverCardProvider>,
    )
    expect(
      enchantments.querySelectorAll(
        '.ledger-row:not([data-row-key^="socket-"], .ledger-row--heading, .ledger-row--subheading)',
      ),
    ).toHaveLength(5)
    expect(setBand).toHaveAttribute('aria-expanded', 'false')
    expect(
      within(enchantments as HTMLElement).getByRole('button', { name: '+1 more' }),
    ).toBeVisible()
    await userEvent.click(
      within(enchantments as HTMLElement).getByRole('button', { name: '+1 more' }),
    )
    expect(
      enchantments.querySelectorAll(
        '.ledger-row:not([data-row-key^="socket-"], .ledger-row--heading, .ledger-row--subheading)',
      ),
    ).toHaveLength(6)
    expect(setBand).toHaveAttribute('aria-expanded', 'false')
    rerender(
      <HoverCardProvider>
        <ItemHoverCard
          item={toCapturedItem({ ...capturedRing, enhancement_bonus: null, effects: [] })}
        />
      </HoverCardProvider>,
    )
    expect(
      enchantments.querySelectorAll(
        '.ledger-row:not([data-row-key^="socket-"], .ledger-row--heading, .ledger-row--subheading)',
      ),
    ).toHaveLength(0)
    expect(setBand).toHaveAttribute('aria-expanded', 'false')
    expect(enchantments.querySelector('.fold__control')).toBeNull()
  })
  it('marks hover words only while its set band has matched rows', async () => {
    const item = toCapturedItem(capturedRing)
    const setDetail = toSetDetail(capturedSet as ApiSetDetail)
    const { container, rerender } = renderWithSets(
      <ItemHoverCard item={item} matchParameters={{ bonus: ['Positive Spell Power'] }} />,
      [setDetail],
    )
    expect(container.querySelector('.resources-effect-ledger .ledger-row--heading')).toBeVisible()
    expect(container.querySelector('.resources-effect-ledger mark')).toBeNull()
    rerender(
      <ItemHoverCard
        item={item}

        matchParameters={{ bonus: ['Melee Power'] }}
        itemMatch={toItemMatch(apiFixture(setTierMatch.items[0].matched) as ApiItemMatch)}
      />,
    )
    await userEvent.click(container.querySelector<HTMLElement>('.ledger-row--heading')!)
    expect(container.querySelector('.ledger-row:has(mark)')).not.toBeNull()
  })
  it('shows shield primary rows and reserves the remaining shield stats for its toggle', async () => {
    const item = toCapturedItem(capturedShield)
    const { container, rerender } = renderItemDetailCard(item)
    expect(container.querySelector('.resources-detail-body')).not.toHaveClass(
      'resources-detail-body--weapon',
    )
    expect(detailStatText(container)).toEqual(['Shield bonus17', 'Max Dex bonus2'])
    expect(container.querySelectorAll('.detail-fact-grid__cell')).toHaveLength(2)
    expect(container.querySelector('.detail-dr-bypass')).toHaveTextContent(
      'DR bypassBludgeon, Magic',
    )
    expect(screen.queryByText('Damage')).toBeNull()
    expect(screen.queryByText('Crit range')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'More details' }))
    expect(detailStatText(container)).toEqual([
      'Shield bonus17',
      'Max Dex bonus2',
      'Spell failure50%',
      'Check penalty-9',
      'DR13',
      'MaterialSteel',
    ])
    rerender(<></>)
    rerender(<ItemHoverCard item={item} />)
    expect(detailStatText(container)).toEqual(['Shield bonus17', 'Max Dex bonus2'])
    expect(container.querySelector('.detail-dr-bypass')).toHaveTextContent(
      'DR bypassBludgeon, Magic',
    )
    expect(screen.getByRole('button', { name: 'More details' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(container.querySelector('.resources-detail-description')).toHaveTextContent(
      item.description!,
    )
  })
  it('shows armor primary cells and description while leaving extras collapsed in hover', () => {
    const { container } = render(<ItemHoverCard item={toCapturedItem(capturedArmor)} />)
    expect(detailStatText(container)).toEqual(['Armor bonus16', 'Max Dex bonus1'])
    expect(container.querySelector('.resources-detail-description')).toHaveTextContent(
      'Some beholders of Xoriat are fitted with resilient metal plates',
    )
    expect(screen.getByRole('button', { name: 'More details' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })
  it('shows no toggle when an item has no details to reveal', () => {
    const { container } = renderItemDetailCard(plainItem)
    expect(container.querySelector('.detail-stats')).toBeNull()
    expect(screen.queryByRole('button', { name: 'More details' })).toBeNull()
  })
  it('uses the fact grid for weapon stats and keeps effect rows in hover', () => {
    const { container, rerender } = render(<ItemHoverCard item={weaponItem()} />)
    expect(container.querySelector('.detail-stats .detail-fact-grid')).not.toBeNull()
    rerender(<ItemHoverCard item={toItem(capturedNecklace as ApiItemDetail)} />)
    const effectRow = container.querySelector('.ledger-row')
    expect(effectRow).toHaveClass('ledger-row')
    expect(effectRow?.querySelector('.resources-effect-name')).toHaveTextContent('Charisma')
    expect(effectRow?.querySelector('.resources-effect-type')).toHaveTextContent('Enhancement')
    expect(effectRow?.querySelector('.resources-effect-value')).toHaveTextContent('+8')
  })
  it('keeps each captured effect value in the item hover rows', () => {
    const { container } = render(<ItemHoverCard item={toItem(capturedBracers as ApiItemDetail)} />)
    const rows = [...container.querySelectorAll('.ledger-row[data-row-key^="effect-"]')]
    expect(rows).toHaveLength(Math.min(5, capturedBracers.effects.length))
    for (const [index, row] of rows.entries()) {
      const captured = capturedBracers.effects[index]
      expect(row.querySelector('.resources-effect-name')).toHaveTextContent(captured.name)
      expect(row.querySelector('.ledger-cell--right')).toHaveTextContent(
        captured.value === null ? '—' : `${captured.value >= 0 ? '+' : ''}${captured.value}`,
      )
      const types = captured.bonus_type
        ? [captured.bonus_type]
        : captured.bonuses.map((bonus) => bonus.bonus_type)
      for (const type of types)
        expect(row.querySelector('.resources-effect-type')).toHaveTextContent(type)
    }
  })
  it('shows an armor enhancement first among the item hover rows', () => {
    const { container } = render(<ItemHoverCard item={toCapturedItem(capturedArmor)} />)
    const firstRow = container.querySelector('.ledger-row')
    expect(firstRow?.querySelector('.resources-effect-name')).toHaveTextContent('Enhancement Bonus')
    expect(firstRow?.querySelector('.resources-effect-type')).toHaveTextContent('Enhancement')
    expect(firstRow?.querySelector('.resources-effect-value')).toHaveTextContent('+5')
  })
  it('omits the enchantment enhancement row for zero or missing values', () => {
    const { rerender } = renderItemDetailCard(
      toCapturedItem({ ...capturedArmor, enhancement_bonus: 0 }),
    )
    expect(screen.queryByRole('row', { name: /Enhancement Bonus/ })).toBeNull()
    rerender(
      <ItemDetailCard item={toCapturedItem({ ...capturedArmor, enhancement_bonus: null })} />,
    )
    expect(screen.queryByRole('row', { name: /Enhancement Bonus/ })).toBeNull()
  })
  it('uses the same columns and ordering for pane and hover extras', async () => {
    const item = weaponItem()
    const pane = render(<ItemDetailCard item={item} />)
    await userEvent.click(screen.getByRole('button', { name: 'More details' }))
    expect(pane.container.querySelector('.detail-extras')).not.toBeNull()
    expect(detailStatText(pane.container).slice(5)).toEqual([
      'TypeGreat Sword',
      'ProficiencyMartial',
      'HandednessTwo-handed',
      'MaterialSteel',
    ])
    const paneExtraText = detailStatText(pane.container).slice(5)
    pane.unmount()
    const hover = render(<ItemHoverCard item={item} />)
    expect(hover.container.querySelectorAll('.detail-fact-grid__cell')).toHaveLength(5)
    await userEvent.click(screen.getByRole('button', { name: 'More details' }))
    expect(hover.container.querySelector('.detail-extras')).not.toBeNull()
    expect(detailStatText(hover.container).slice(5)).toEqual(paneExtraText)
  })
  it('keeps long values in their own column entry without dotted rules', async () => {
    const item = weaponItem({
      weapon_type: '1234567890123456789012',
      proficiency: '12345678901234567890123',
      dr_bypass: [],
    })
    const { container } = renderItemDetailCard(item)
    await userEvent.click(screen.getByRole('button', { name: 'More details' }))
    const entries = Array.from(container.querySelectorAll('.detail-extras__entry'))
    expect(entries).toHaveLength(4)
    expect(entries[0]).toHaveTextContent('Type1234567890123456789012')
    expect(entries[1]).toHaveTextContent('Proficiency12345678901234567890123')
    expect(entries.every((entry) => !entry.classList.contains('detail-extras__entry--wide'))).toBe(
      true,
    )
  })
})
describe('ItemDetailCard obtained-from layout', () => {
  it('declares one source view for both card variants', () => {
    const sectionSpy = vi.spyOn(itemDetailSections, 'itemDetailSection')
    renderItemDetailCard(toItem(capturedNecklace as ApiItemDetail))
    const sourceSection = sectionSpy.mock.calls.find(([section]) => section.key === 'sources')![0]
    expect(sourceSection.BriefView).toBeUndefined()
    expect(sourceSection.briefEntryLimit).toBe(3)
    sectionSpy.mockRestore()
  })
  it('uses only the served loot label, even when a raid has none', () => {
    const detail = apiFixture(capturedNecklace) as ApiItemDetail
    const item = toItem({
      ...detail,
      quests: detail.quests.map((quest) => ({ ...quest, is_raid: true })),
      sources: detail.sources.map((source) => ({ ...source, loot_label: null })),
    })
    const { container } = renderItemDetailCard(item)
    expect(container.querySelector('.resources-item-source-raid')).toBeNull()
    expect(container.querySelector('.resources-item-source-details')).toHaveTextContent(
      /^End chest$/,
    )
  })
  it('places mapped quest details and raid and rare words in two columns without chips', async () => {
    const apiItem = capturedNecklace as ApiItemDetail
    const item = toItem({
      ...apiItem,
      sources: apiItem.sources.map((source) => ({
        ...source,
        loot_type: 'raid',
        loot_label: 'Raid',
      })),
      quests: apiItem.quests.map((lootQuest) => ({
        ...lootQuest,
        loot_type: 'raid',
        is_raid: true,
        is_rare: true,
      })),
    })
    const { container } = render(
      <HoverCardProvider>
        <ItemDetailCard item={item} />
      </HoverCardProvider>,
    )
    const row = container.querySelector('.resources-item-source-row')!
    expect(
      row.querySelector('.resources-item-source-head .resources-item-source-name'),
    ).toHaveTextContent('Friends in Low Places')
    expect(row.querySelector('.resources-item-source-details')).toHaveTextContent(
      /End chest, Raid, Rare/,
    )
    expect(
      row.querySelector('.resources-item-source-right .resources-item-source-level'),
    ).toHaveTextContent('Level 16 / 26')
    await userEvent.click(row.querySelector('.resources-item-source-level')!)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Heroic 16, epic 26')
    expect(row.querySelector('.resources-item-source-location')).toHaveTextContent(
      'Shadowfell Conspiracy › Purple Dragon Knights',
    )
    expect(row.querySelector('.resources-chip')).toBeNull()
  })
  it('places mapped adventure-pack descriptors beneath their names', () => {
    const { container } = renderItemDetailCard(toItem(capturedWeapon as ApiItemDetail))
    const rows = Array.from(container.querySelectorAll('.resources-item-source-row'))
    const packRow = rows.find(
      (row) =>
        row.querySelector('.resources-item-source-title')?.textContent === 'Magic of Myth Drannor',
    )!
    expect(
      packRow.querySelector('.resources-item-source-subline .resources-item-source-details'),
    ).toHaveTextContent(/Anywhere in the pack, Any end chest/)
    expect(packRow.querySelector('.resources-item-source-right')).toBeNull()
  })
  it('places mapped quest-chain descriptors beneath their names', () => {
    const { container } = renderItemDetailCard(toItem(capturedArmor as ApiItemDetail))
    const rows = Array.from(container.querySelectorAll('.resources-item-source-row'))
    const chainRow = rows.find(
      (row) =>
        row.querySelector('.resources-item-source-descriptor')?.textContent === 'Chain end reward',
    )!
    expect(
      chainRow.querySelector('.resources-item-source-subline .resources-item-source-details'),
    ).toHaveTextContent('Chain end reward')
    expect(chainRow.querySelector('.resources-item-source-right')).toBeNull()
    expect(container.querySelector('.resources-item-source-list .resources-chip')).toBeNull()
  })
  it('separates each pack descriptor and Rare with the shared line', () => {
    const apiItem = capturedWeapon as ApiItemDetail
    const { container } = renderItemDetailCard(
      toItem({
        ...apiItem,
        adventure_packs: apiItem.adventure_packs.map((adventurePack) => ({
          ...adventurePack,
          is_rare: true,
        })),
      }),
    )
    const packRow = Array.from(container.querySelectorAll('.resources-item-source-row')).find(
      (row) =>
        row.querySelector('.resources-item-source-title')?.textContent === 'Magic of Myth Drannor',
    )!
    expect(
      within(packRow.querySelector<HTMLElement>('.resources-item-source-details')!).getByText(
        matchingFacts('Anywhere in the pack', 'Any end chest', 'Rare'),
      ),
    ).toBeInTheDocument()
    expect(packRow.querySelectorAll('.resources-item-source-descriptor')).toHaveLength(2)
    expect(packRow.querySelector('.resources-item-source-rare')).toHaveTextContent('Rare')
  })
  it('shows an epic-only level and omits missing pack and patron details', () => {
    const apiItem = capturedNecklace as ApiItemDetail
    const { container } = renderItemDetailCard(
      toItem({
        ...apiItem,
        quests: apiItem.quests.map((lootQuest) => ({
          ...lootQuest,
          level: null,
          pack: null,
          patron: null,
        })),
      }),
    )
    expect(container.querySelector('.resources-item-source-level')).toHaveTextContent('Level 26')
    expect(container.querySelector('.resources-item-source-level')).not.toHaveAttribute(
      'data-toggles-card',
    )
    expect(container.querySelector('.resources-item-source-location')).toBeNull()
  })
  it('omits the right column when both quest levels and location are absent', () => {
    const apiItem = capturedNecklace as ApiItemDetail
    const { container } = renderItemDetailCard(
      toItem({
        ...apiItem,
        quests: apiItem.quests.map((lootQuest) => ({
          ...lootQuest,
          level: null,
          epic_level: null,
          pack: null,
          patron: null,
        })),
      }),
    )
    expect(container.querySelector('.resources-item-source-right')).toBeNull()
  })
})
describe('ItemDetailCard drop locations', () => {
  it('shows a weapon’s primary rows with facts, effects, and drops for hover', () => {
    render(
      <ItemHoverCard
        item={{
          ...weaponItem({ critical_threat_range: 1, critical: '20/x2' }),
          quests: [quest()],
        }}
      />,
    )
    expect(
      screen.getByRole('heading', { name: 'Greatsword of the Fallen Age' }),
    ).toBeInTheDocument()
    expect(screen.getByText('ML')).toBeInTheDocument()
    expect(
      screen.getByText("Delera's Tomb", { selector: '.resources-hover-anchor' }),
    ).toBeInTheDocument()
    expect(
      Array.from(document.querySelectorAll('.detail-stats .detail-fact-grid__cell')).map(
        (cell) => cell.textContent,
      ),
    ).toEqual([
      'Damage1.6[2d6]+5',
      'Crit range20',
      'Crit multiplier×2',
      'Attack modSTR',
      'Damage modSTR',
    ])
    expect(screen.getByRole('button', { name: 'More details' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })
  it('sets only the quest level digits in number type', () => {
    renderItemDetailCard({ ...plainItem, quests: [quest({ level: 25 })] })
    const level = screen.getByText(/^Level/)
    expect(level).toHaveTextContent('Level 25')
    expect(level.querySelector('.num')?.textContent).toBe('25')
  })
  it('renders a wiki link icon next to each quest in Obtained from', () => {
    renderItemDetailCard({ ...plainItem, quests: [quest()] })
    const link = screen.getByRole('link', { name: "Open Delera's Tomb on DDO Wiki" })
    expect(link).toHaveAttribute('href', "https://ddowiki.com/page/Delera's_Tomb")
    expect(link.parentElement).toHaveAttribute('data-tip', 'Open on ddowiki')
  })
  it('marks a raid drop beneath the quest name', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      quests: [quest({ patron: 'The Free Agents', raidLabel: 'Raid', isRaid: true })],
    })
    expect(
      container.querySelector('.resources-item-source-details .resources-item-source-raid'),
    ).toHaveTextContent('Raid')
    expect(container.querySelector('.resources-item-source-level')).toHaveTextContent('Level 8')
    expect(container.querySelector('.resources-item-source-location')).toHaveTextContent(
      'The Free Agents',
    )
  })
  it('marks a rare drop after the raid word', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      quests: [quest({ raidLabel: 'Raid', isRaid: true, isRareLoot: true })],
    })
    expect(container.querySelector('.resources-item-source-details')).toHaveTextContent(
      /Raid, Rare/,
    )
    expect(container.querySelector('.resources-item-source-list .resources-chip')).toBeNull()
  })
  it('shows Rare only on the quests where the item is rare', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      quests: [
        quest({ slug: slugFromPathSegment('test-1')!, name: 'Tempest Spine', isRareLoot: true }),
        quest({ slug: slugFromPathSegment('test-2')!, name: 'The Pit' }),
      ],
    })
    const rows = container.querySelectorAll('.resources-item-source-row')
    expect(rows[0].querySelector('.resources-item-source-rare')).toHaveTextContent('Rare')
    expect(rows[1].querySelector('.resources-item-source-rare')).toBeNull()
  })
  it('labels an end reward beneath the name when there is no chest', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      quests: [quest({ rewardLabel: 'End reward' })],
    })
    expect(container.querySelector('.resources-item-source-details')).toHaveTextContent(
      /^End reward$/,
    )
    expect(container.querySelector('.resources-item-source-level')).toHaveTextContent('Level 8')
  })
  it('names the chest after the quest name in sentence case', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      quests: [quest({ chests: ["althea's chest"] })],
    })
    expect(
      container.querySelector('.resources-item-source-details .resources-item-source-chest'),
    ).toHaveTextContent("Althea's chest")
  })
  it('renders one row for a quest that is both a chest drop and the end reward', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = renderItemDetailCard({
      ...plainItem,
      quests: [quest({ chests: ['end chest'], rewardLabel: 'End reward', isRareLoot: true })],
    })
    const rows = container.querySelectorAll('.resources-item-source-row')
    expect(rows).toHaveLength(1)
    expect(rows[0].querySelector('.resources-item-source-chest')).toHaveTextContent('End chest')
    expect(rows[0].querySelector('.resources-item-source-details')).toHaveTextContent(
      /End chest, End reward, Rare/,
    )
    expect(rows[0].querySelector('.resources-item-source-level')).toHaveTextContent('Level 8')
    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })
  it('lists a quest chain end reward after the quest rows with Rare and a wiki link', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      quests: [quest()],
      questChains: [
        {
          slug: slugFromPathSegment('test-3')!,
          name: 'The Lost Seekers',
          lootLabel: 'Chain end reward',
          isRareLoot: true,
          wikiUrl: null,
        },
      ],
    })
    const rows = container.querySelectorAll('.resources-item-source-row')
    expect(rows).toHaveLength(2)
    expect(rows[1].querySelector('.resources-item-source-title')).toHaveTextContent(
      'The Lost Seekers',
    )
    expect(rows[1].querySelector('.resources-item-source-rare')).toHaveTextContent('Rare')
    expect(rows[1].querySelector('.resources-item-source-descriptor')).toHaveTextContent(
      'Chain end reward',
    )
    expect(
      screen.getByRole('link', { name: 'Open The Lost Seekers on DDO Wiki' }),
    ).toBeInTheDocument()
  })
  it('lists a saga reward per tier with the tier in sentence case', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      sagas: [
        {
          slug: slugFromPathSegment('test-1')!,
          name: 'Masterminds of Sharn',
          tier: 'epic',
          lootLabel: 'Saga reward',
          isRareLoot: false,
          wikiUrl: null,
        },
        {
          slug: slugFromPathSegment('test-1')!,
          name: 'Masterminds of Sharn',
          tier: 'legendary',
          lootLabel: 'Saga reward',
          isRareLoot: true,
          wikiUrl: null,
        },
      ],
    })
    expect(screen.getByText('Obtained from')).toBeInTheDocument()
    const rows = container.querySelectorAll('.resources-item-source-row')
    expect(
      Array.from(rows).map((r) =>
        Array.from(r.querySelectorAll('.resources-item-source-descriptor')).map(
          (descriptor) => descriptor.textContent,
        ),
      ),
    ).toEqual([
      ['Saga reward', 'Epic'],
      ['Saga reward', 'Legendary'],
    ])
    expect(rows[0].querySelector('.resources-item-source-rare')).toBeNull()
    expect(rows[1].querySelector('.resources-item-source-rare')).toHaveTextContent('Rare')
    expect(
      screen.getAllByRole('link', { name: 'Open Masterminds of Sharn on DDO Wiki' }),
    ).toHaveLength(2)
  })
  it('lists a saga reward with no tier as Saga reward alone', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      sagas: [
        {
          slug: slugFromPathSegment('test-1')!,
          name: 'Masterminds of Sharn',
          tier: null,
          lootLabel: 'Saga reward',
          isRareLoot: false,
          wikiUrl: null,
        },
      ],
    })
    expect(container.querySelector('.resources-item-source-descriptor')).toHaveTextContent(
      /^Saga reward$/,
    )
  })
  it('lists an adventure pack drop as Anywhere in the pack with the chest, Rare and wiki link', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      adventurePackDrops: [packDrop({ isRareLoot: true })],
    })
    expect(screen.getByText('Obtained from')).toBeInTheDocument()
    expect(container.querySelector('.resources-item-source-title')).toHaveTextContent(
      'The Isle of Dread',
    )
    expect(
      Array.from(container.querySelectorAll('.resources-item-source-descriptor')).map(
        (descriptor) => descriptor.textContent,
      ),
    ).toEqual(['Anywhere in the pack', 'Any legendary chest'])
    expect(container.querySelector('.resources-item-source-rare')).toHaveTextContent('Rare')
    expect(
      screen.getByRole('link', { name: 'Open The Isle of Dread on DDO Wiki' }),
    ).toHaveAttribute('href', 'https://ddowiki.com/page/The_Isle_of_Dread')
  })
  it('lists an adventure pack drop with no chest as Anywhere in the pack alone', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      adventurePackDrops: [packDrop({ chest: null })],
    })
    expect(container.querySelector('.resources-item-source-descriptor')).toHaveTextContent(
      /^Anywhere in the pack$/,
    )
  })
  it('links quest chain and saga rows to their wiki_url when the API gives one', () => {
    renderItemDetailCard({
      ...plainItem,
      questChains: [
        {
          slug: slugFromPathSegment('test-3')!,
          name: 'The Lost Seekers',
          lootLabel: 'Chain end reward',
          isRareLoot: false,
          wikiUrl: 'https://ddowiki.com/page/The_Lost_Seekers_(chain)',
        },
      ],
      sagas: [
        {
          slug: slugFromPathSegment('test-1')!,
          name: 'Masterminds of Sharn',
          tier: 'epic',
          lootLabel: 'Saga reward',
          isRareLoot: false,
          wikiUrl: 'https://ddowiki.com/page/Masterminds_of_Sharn_(saga)',
        },
      ],
    })
    expect(screen.getByRole('link', { name: 'Open The Lost Seekers on DDO Wiki' })).toHaveAttribute(
      'href',
      'https://ddowiki.com/page/The_Lost_Seekers_(chain)',
    )
    expect(
      screen.getByRole('link', { name: 'Open Masterminds of Sharn on DDO Wiki' }),
    ).toHaveAttribute('href', 'https://ddowiki.com/page/Masterminds_of_Sharn_(saga)')
  })
  it('builds the quest chain and saga wiki links from the name when the API gives no wiki_url', () => {
    renderItemDetailCard({
      ...plainItem,
      questChains: [
        {
          slug: slugFromPathSegment('test-3')!,
          name: 'The Lost Seekers',
          lootLabel: 'Chain end reward',
          isRareLoot: false,
          wikiUrl: null,
        },
      ],
      sagas: [
        {
          slug: slugFromPathSegment('test-1')!,
          name: 'Masterminds of Sharn',
          tier: null,
          lootLabel: 'Saga reward',
          isRareLoot: false,
          wikiUrl: null,
        },
      ],
    })
    expect(screen.getByRole('link', { name: 'Open The Lost Seekers on DDO Wiki' })).toHaveAttribute(
      'href',
      'https://ddowiki.com/page/The_Lost_Seekers',
    )
    expect(
      screen.getByRole('link', { name: 'Open Masterminds of Sharn on DDO Wiki' }),
    ).toHaveAttribute('href', 'https://ddowiki.com/page/Masterminds_of_Sharn')
  })
  it('shows no chest when the drop text names none', () => {
    const { container } = renderItemDetailCard({ ...plainItem, quests: [quest()] })
    expect(container.querySelector('.resources-item-source-chest')).toBeNull()
  })
  it('falls back to the free-text drop location when no quests are linked', () => {
    renderItemDetailCard({ ...plainItem, dropLocation: 'Vendor: House Kundarak' })
    expect(screen.getByText('Obtained from')).toBeInTheDocument()
    expect(screen.getByText('Vendor: House Kundarak')).toBeInTheDocument()
  })
  it('renders no Obtained from section when the item has no source at all', () => {
    renderItemDetailCard(plainItem)
    expect(screen.queryByText('Obtained from')).toBeNull()
    expect(screen.queryByText('Drops from')).toBeNull()
  })
})
describe('ItemDetailCard sources beyond quests', () => {
  function rowDescriptorText(container: HTMLElement): string[] {
    return Array.from(container.querySelectorAll('.resources-item-source-row')).map((row) =>
      Array.from(row.querySelectorAll('.resources-item-source-descriptor'))
        .map((descriptor) => descriptor.textContent)
        .join(', '),
    )
  }
  it('lists a crafting system as Crafted at with a wiki link to its page', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      sourcesBeyondQuests: [itemSource()],
    })
    expect(screen.getByText('Obtained from')).toBeInTheDocument()
    expect(container.querySelector('.resources-item-source-title')).toHaveTextContent(
      'Thunder-Forged',
    )
    expect(rowDescriptorText(container)).toEqual(['Crafted at'])
    expect(screen.getByRole('link', { name: 'Open Thunder-Forged on DDO Wiki' })).toHaveAttribute(
      'href',
      'https://ddowiki.com/page/Thunder-Forged',
    )
  })
  it('lists a challenge pack as Challenge rewards with Rare', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      sourcesBeyondQuests: [
        itemSource({
          kind: 'challengePack',
          lootLabel: 'Challenge rewards',
          key: 'challengePack-test-62',
          name: 'Secrets of the Artificers',
          isRareLoot: true,
          wikiUrl: 'https://ddowiki.com/page/Secrets_of_the_Artificers',
        }),
      ],
    })
    expect(rowDescriptorText(container)).toEqual(['Challenge rewards'])
    expect(container.querySelector('.resources-item-source-rare')).toHaveTextContent('Rare')
  })
  it('lists a vendor as Sold by with its location and cost', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      sourcesBeyondQuests: [
        itemSource({
          kind: 'vendor',
          lootLabel: 'Sold by',
          key: 'vendor-test-1',
          name: 'Morten Edgewright',
          vendorLocation: 'The Harbor',
          price: [
            createCostLine('vendor_currency', slugFromPathSegment('test-token')!, 'Token', 50),
          ],
        }),
      ],
    })
    expect(rowDescriptorText(container)).toEqual(['Sold by, The Harbor'])
    expect(container.querySelector('.cost-line')).toHaveTextContent('50 × Token')
  })
  it('lists a vendor with no location or cost as Sold by alone', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      sourcesBeyondQuests: [
        itemSource({ kind: 'vendor', lootLabel: 'Sold by', key: 'vendor-test-1', name: 'Morten' }),
      ],
    })
    expect(rowDescriptorText(container)).toEqual(['Sold by'])
  })
  it('lists an event as Event reward', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      sourcesBeyondQuests: [
        itemSource({
          kind: 'event',
          lootLabel: 'Event reward',
          key: 'event-test-4',
          name: 'The Night Revels',
        }),
      ],
    })
    expect(rowDescriptorText(container)).toEqual(['Event reward'])
  })
  it('names starter gear by its level and shows no wiki link when the API gives no page', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      sourcesBeyondQuests: [
        itemSource({
          kind: 'starter',
          lootLabel: null,
          key: 'starter-15',
          name: 'Starter gear at level 15',
          characterLevel: 15,
          wikiUrl: null,
        }),
      ],
    })
    expect(container.querySelector('.resources-item-source-title')).toHaveTextContent(
      'Starter gear at level 15',
    )
    expect(container.querySelector('.resources-item-source-row .wiki-link-icon')).toBeNull()
  })
  it('lists adventure pack drops after the quests and sources beyond quests after the chain and saga rows', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      quests: [quest()],
      adventurePackDrops: [packDrop()],
      questChains: [
        {
          slug: slugFromPathSegment('test-3')!,
          name: 'The Lost Seekers',
          lootLabel: 'Chain end reward',
          isRareLoot: false,
          wikiUrl: null,
        },
      ],
      sagas: [
        {
          slug: slugFromPathSegment('test-1')!,
          name: 'Masterminds of Sharn',
          tier: null,
          lootLabel: 'Saga reward',
          isRareLoot: false,
          wikiUrl: null,
        },
      ],
      sourcesBeyondQuests: [itemSource()],
    })
    expect(
      Array.from(container.querySelectorAll('.resources-item-source-title')).map(
        (t) => t.textContent,
      ),
    ).toEqual([
      "Delera's Tomb",
      'The Isle of Dread',
      'The Lost Seekers',
      'Masterminds of Sharn',
      'Thunder-Forged',
    ])
  })
  it('shows the linked sources instead of the free-text drop location', () => {
    renderItemDetailCard({
      ...plainItem,
      dropLocation: 'Thunder-Forged, Crafted from various ingredients',
      sourcesBeyondQuests: [itemSource()],
    })
    expect(screen.queryByText('Thunder-Forged, Crafted from various ingredients')).toBeNull()
  })
})
describe('ItemDetailCard header attributes', () => {
  it('keeps every note kind on its affected row and header in both card variants', async () => {
    const cases = {
      game_bug: {
        line: plagueWolfResponse.bonuses.find((line) => line.notes.length > 0)!,
        entityNote: plagueWolfResponse.notes[0],
        label: 'Bug',
        symbol: '!',
        prefix: 'Intended',
        expectedValue: plagueWolfResponse.notes[0].intended,
      },
      unverified: {
        line: rampartResponse.effects.find((line) => line.notes.length > 0)!,
        entityNote: smallbladeResponse.notes[0],
        label: 'Unverified',
        symbol: '?',
        prefix: 'Assumed',
        expectedValue: rampartResponse.effects.flatMap((line) => line.notes)[0].assumed,
      },
    } satisfies Record<NoteKind, unknown>
    for (const noteCase of Object.values(cases)) {
      const note = noteCase.line.notes[0]
      const item = toItem({
        ...apiFixture(rampartResponse),
        notes: [noteCase.entityNote],
        effects: apiFixture(rampartResponse).effects.map((effect, index) => ({
          ...effect,
          notes: index === 1 ? [note] : [],
        })),
      } as ApiItemDetail)
      for (const Card of [ItemDetailCard, ItemHoverCard]) {
        const { container, unmount } = render(
          <HoverCardProvider>
            <Card item={item} />
          </HoverCardProvider>,
        )
        const rows = container.querySelectorAll('.ledger-row')
        const affectedRow = Array.from(rows).find((row) =>
          row.textContent?.includes(noteCase.label),
        )!
        expect(affectedRow).toBe(rows[item.enhancementBonus ? 2 : 1])
        expect(affectedRow).toHaveTextContent(item.effects[1].name)
        const marker = within(affectedRow as HTMLElement).getByText(
          `${noteCase.symbol} ${noteCase.label}`,
        )
        expect(marker).toHaveTextContent(`${noteCase.symbol} ${noteCase.label}`)
        for (const row of rows)
          if (row !== affectedRow)
            expect(
              within(row as HTMLElement).queryByText(`${noteCase.symbol} ${noteCase.label}`),
            ).toBeNull()
        expect(container.querySelectorAll('.resources-note-marker')).toHaveLength(2)
        const headerNote = container.querySelector<HTMLElement>(
          '.detail-card__header .resources-note-marker',
        )!
        expect(headerNote).toHaveTextContent(`${noteCase.symbol} ${noteCase.label}`)
        expect(headerNote.closest('.resources-chip')).toBeNull()
        await userEvent.hover(marker)
        const tooltip = await screen.findByRole('tooltip')
        expect(tooltip).toHaveTextContent(note.text)
        expect(tooltip).toHaveTextContent(`${noteCase.prefix}: ${noteCase.expectedValue}`)
        await userEvent.unhover(marker)
        await userEvent.hover(headerNote)
        expect(await screen.findByRole('tooltip')).toHaveTextContent(noteCase.entityNote.text)
        const entityValue =
          noteCase.prefix === 'Intended'
            ? noteCase.entityNote.intended
            : noteCase.entityNote.assumed
        expect(screen.getByRole('tooltip')).toHaveTextContent(`${noteCase.prefix}: ${entityValue}`)
        unmount()
      }
    }
  })
  it('keeps source links in both variants and the header icon only in the pane', () => {
    const item = {
      ...plainItem,
      wikiUrl: 'https://ddowiki.com/page/Item:Voice_of_the_Master',
      quests: [quest()],
    }
    const { container, rerender } = render(<ItemHoverCard item={item} />)
    expect(container.querySelector('.detail-card__name-row a')).toBeNull()
    const source = screen
      .getByRole('link', { name: "Open Delera's Tomb on DDO Wiki" })
      .getAttribute('href')
    rerender(<ItemDetailCard item={item} />)
    expect(screen.getByRole('link', { name: "Open Delera's Tomb on DDO Wiki" })).toHaveAttribute(
      'href',
      source,
    )
    const nameRow = container.querySelector('.detail-card__name-row')!
    const link = within(nameRow as HTMLElement).getByRole('link', {
      name: 'Open Voice of the Master on DDO Wiki',
    })
    expect(link).toHaveAttribute('href', 'https://ddowiki.com/page/Item:Voice_of_the_Master')
    expect(link.parentElement).toHaveAttribute('data-tip', 'Open on ddowiki')
    expect(link.parentElement?.previousElementSibling).toHaveTextContent('Voice of the Master')
  })
  it('shows the wiki link once in the pane header', () => {
    renderItemDetailCard({
      ...plainItem,
      wikiUrl: 'https://ddowiki.com/page/Item:Voice_of_the_Master',
    })
    expect(
      screen.getAllByRole('link', { name: 'Open Voice of the Master on DDO Wiki' }),
    ).toHaveLength(1)
  })
  it('shows the signed enhancement in the table without a Set title fact', () => {
    const { container } = renderItemDetailCard({
      ...plainItem,
      enhancementBonus: 5,
      sets: capturedRing.sets,
    })
    expect(container.querySelector('.detail-fact-grid')).toBeNull()
    expect(container.querySelector('.resources-effect-ledger .ledger-row')).toHaveTextContent(
      'Enhancement BonusEnhancement+5',
    )
    expect(container.querySelector('.detail-card__header')).not.toHaveTextContent('Set')
    expect(screen.queryByRole('button', { name: 'More details' })).toBeNull()
  })
  it('lists clickies with their description', () => {
    renderItemDetailCard({
      ...plainItem,
      clickies: [{ name: 'Haste', description: 'Haste (3 charges)' }],
    })
    expect(screen.getByText('Clickies')).toBeInTheDocument()
    expect(screen.getByText('Haste (3 charges)')).toBeInTheDocument()
  })
  it('keeps the pane description and clickies in the hover variant', () => {
    const item = {
      ...plainItem,
      description: 'A useful trinket.',
      clickies: [{ name: 'Haste', description: 'Haste (3 charges)' }],
    }
    const { rerender } = renderItemDetailCard(item)
    expect(screen.getByText('A useful trinket.')).toBeInTheDocument()
    expect(screen.getByText('Haste (3 charges)')).toBeInTheDocument()
    rerender(<ItemHoverCard item={item} />)
    expect(screen.getByText('A useful trinket.')).toBeInTheDocument()
    expect(screen.getByText('Haste (3 charges)')).toBeInTheDocument()
  })
  it('reveals and collapses an overflowing hover description without losing its text', async () => {
    const scrollHeight = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(120)
    const clientHeight = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(48)
    const description = 'A long description that spans more than three lines in the hover card.'
    render(<ItemHoverCard item={{ ...plainItem, description }} />)
    const paragraph = screen.getByText(description)
    expect(paragraph).toHaveClass('resources-detail-description--brief')
    expect(paragraph).not.toHaveClass('resources-detail-description--expanded')
    expect(screen.getByRole('button', { name: 'Show more' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
    expect(paragraph).toHaveClass('resources-detail-description--expanded')
    expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Show less' }))
    expect(paragraph).not.toHaveClass('resources-detail-description--expanded')
    expect(screen.getByRole('button', { name: 'Show more' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(paragraph).toHaveTextContent(description)
    scrollHeight.mockRestore()
    clientHeight.mockRestore()
  })
  it('keeps a three-line hover description collapsed when overflow rounds to one pixel', () => {
    let measuredScrollHeight = 49
    let notifyResize = (): void => {}
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          notifyResize = (): void => callback([], this as ResizeObserver)
        }
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      },
    )
    const scrollHeight = vi
      .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
      .mockImplementation(() => measuredScrollHeight)
    const clientHeight = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(48)
    try {
      const item = toCapturedItem(capturedArmor)
      const { container } = render(<ItemHoverCard item={item} />)
      expect(container.querySelector('.resources-detail-description--brief')).toHaveTextContent(
        'Some beholders of Xoriat',
      )
      expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
      fireEvent.click(container.querySelector('.resources-detail-description--brief')!)
      expect(container.querySelector('.resources-detail-description--expanded')).toBeNull()
      measuredScrollHeight = 48
      act(() => notifyResize())
      expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
      expect(screen.getByRole('button', { name: 'More details' })).toBeInTheDocument()
    } finally {
      scrollHeight.mockRestore()
      clientHeight.mockRestore()
      vi.unstubAllGlobals()
    }
  })
  it('remeasures a clipped description after its font loads without a box resize', () => {
    let measuredScrollHeight = 78
    const fontSet = new EventTarget()
    const previousFontSet = Object.getOwnPropertyDescriptor(document, 'fonts')
    Object.defineProperty(document, 'fonts', { configurable: true, value: fontSet })
    const scrollHeight = vi
      .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
      .mockImplementation(() => measuredScrollHeight)
    const clientHeight = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(59)
    try {
      const item = toCapturedItem(capturedArmor)
      const { container, rerender } = render(<ItemHoverCard item={item} />)
      expect(screen.getByRole('button', { name: 'Show more' })).toBeInTheDocument()
      measuredScrollHeight = 59
      act(() => fontSet.dispatchEvent(new Event('loadingdone')))
      expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
      expect(container.querySelector('.resources-detail-description--brief')).toBeInTheDocument()
      measuredScrollHeight = 78
      rerender(<ItemHoverCard item={{ ...item, description: `${item.description} More text.` }} />)
      expect(screen.getByRole('button', { name: 'Show more' })).toBeInTheDocument()
    } finally {
      scrollHeight.mockRestore()
      clientHeight.mockRestore()
      if (previousFontSet) Object.defineProperty(document, 'fonts', previousFontSet)
      else Reflect.deleteProperty(document, 'fonts')
    }
  })
})
describe('ItemDetailCard data source', () => {
  it('shows no Source row for an item the wiki supplied', () => {
    renderItemDetailCard({
      ...plainItem,
      wikiUrl: 'https://ddowiki.com/page/Item:Garbage_Can_Lid',
    })
    expect(screen.queryByText('Source')).toBeNull()
    expect(screen.queryByText('DDO Wiki (not yet in DDOBuilderV2)')).toBeNull()
  })
})
describe('ItemDetailCard legacy chip', () => {
  it('shows a Legacy chip next to the name of a legacy item', () => {
    const { container } = renderItemDetailCard({ ...plainItem, isLegacy: true })
    const chip = container.querySelector('.detail-card__header .resources-chip[data-kind="legacy"]')
    expect(chip).toHaveTextContent('Legacy')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/^Voice of the Master$/)
  })
  it('shows no Legacy chip on a current item', () => {
    const { container } = renderItemDetailCard(plainItem)
    expect(container.querySelector('.resources-chip[data-kind="legacy"]')).toBeNull()
  })
})
describe('ItemDetailCard action row', () => {
  it.each(['Add to compare', 'Compare in Gear', 'Add to farm list'])(
    'renders %s disabled',
    (label) => {
      renderItemDetailCard(plainItem)
      expect(screen.getByRole('button', { name: label })).toBeDisabled()
    },
  )
  it('says the actions are coming later', () => {
    renderItemDetailCard(plainItem)
    expect(screen.getByText('These actions are coming later.')).toBeInTheDocument()
  })
})
it.each(pricedItems)(
  'renders every captured vendor price for $name in pane and hover',
  (response) => {
    for (const Card of [ItemDetailCard, ItemHoverCard]) {
      const { container, unmount } = render(<Card item={toItem(response as ApiItemDetail)} />)
      const lines = response.vendors.flatMap((vendor) => vendor.price)
      expect(
        Array.from(container.querySelectorAll('.cost-line'), (line) => line.textContent),
      ).toEqual(lines.map((line) => `${line.quantity} × ${line.name}`))
      for (const line of container.querySelectorAll('.cost-line'))
        expect(line.querySelector('a, button')).toBeNull()
      unmount()
    }
  },
)
function setBands(container: HTMLElement): string[] {
  return [...container.querySelectorAll('.ledger-row--heading')].map((row) =>
    row.getAttribute('data-row-key')!,
  )
}

describe.each([
  ['pane', ItemDetailCard],
  ['hover', ItemHoverCard],
] as const)('picked sets in %s', (_variant, Card) => {
  const suppressor: SocketPick = {
    kind: 'augment',
    augment: toAugmentSummary(
      apiFixture(blue.augments.find((augment) => augment.slug === 'subtle-blade')!) as ApiAugment,
    ),
    recipePosition: 0,
  }
  const filled = galleryItemBySlug(gallerySlug('filled-sockets'))
  const own = galleryItemBySlug(gallerySlug('stormforged-helm')).sets
  const [storm, moon] = own.map((set) => `set-${set.slug}`)
  const grant = GALLERY_FILLED_SOCKET_PICKS.get('socket-4')!
  const shared = GALLERY_FILLED_SOCKET_PICKS.get('socket-1')!

  it('keeps each set once across the item and multiple choices until the last pick clears', () => {
    const item = GALLERY_CHOICE_SHAPES_ITEM
    const optionSlot = item.craftingSlots.find((slot) =>
      slot.options.some((option) => option.sets.length),
    )!
    const position = optionSlot.options.findIndex((option) => option.sets.length)
    const option = optionSlot.options[position]
    const pick: SocketPick = { kind: 'option', option, position, recipePosition: 0 }
    const picks: Map<string, SocketPick> = new Map(
      item.craftingSlots
        .filter((slot) => slot.options.includes(option))
        .slice(0, 2)
        .map((slot) => [`socket-${slot.sortOrder}`, pick]),
    )
    expect(picks.size).toBe(2)
    const card = (sets: Item['sets']): ReactElement => (
      <Card item={{ ...item, sets }} socketPicks={{ kind: 'readonly', picks: new Map(picks) }} />
    )
    const { container, rerender } = renderWithSets(card(own), GALLERY_SETS)
    expect(setBands(container)).toEqual([storm, moon])
    rerender(card([]))
    expect(setBands(container)).toEqual([storm])
    for (const key of picks.keys()) {
      picks.delete(key)
      rerender(card([]))
      expect(setBands(container)).toEqual(picks.size ? [storm] : [])
    }
  })

  it('replaces every other set, own or picked, while the granting socket is reachable', () => {
    const item = { ...filled, sets: own }
    const picks = new Map<string, SocketPick>([
      ['socket-4/grant-0', suppressor],
      ['socket-1', shared],
    ])
    const card = (): ReactElement => (
      <Card item={item} socketPicks={{ kind: 'readonly', picks: new Map(picks) }} />
    )
    const { container, rerender } = renderWithSets(card(), GALLERY_SETS)
    expect(setBands(container)).toEqual([storm, moon])
    expect(fetch).not.toHaveBeenCalled()
    picks.set('socket-4', grant)
    rerender(card())
    expect(setBands(container)).toEqual([])
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain('/v1/sets/subtle-blade')
    picks.delete('socket-4/grant-0')
    rerender(card())
    expect(setBands(container)).toEqual([storm, moon])
  })

  it('drops a failed own set notice when a suppressor replaces the own sets', async () => {
    const item = toCapturedItem(capturedTwoSetItem)
    const key = `socket-${item.augmentSockets.find((socket) => socket.label === 'blue')!.sortOrder}`
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('offline'))
    const { container, rerender } = renderWithSets(<Card item={item} />, [
      toSetDetail(capturedDevilSet as ApiSetDetail),
    ])
    const retry = await screen.findByRole('button', { name: 'Retry' })
    expect(setBands(container)).toEqual([`set-${capturedDevilSet.slug}`])
    rerender(
      <Card item={item} socketPicks={{ kind: 'readonly', picks: new Map([[key, suppressor]]) }} />,
    )
    expect(retry).not.toBeInTheDocument()
    expect(setBands(container)).toEqual([])
    rerender(<Card item={item} />)
    expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible()
  })

  it('keeps a loaded picked set while another fails and retries just that set', async () => {
    const { socketKey, pick } = GALLERY_CHOICE_SHAPES.find(({ pick }) => pick.kind === 'augment')!
    const requests = vi
      .mocked(fetch)
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(Response.json(escalation))
    const { container } = renderWithSets(
      <Card
        item={GALLERY_CHOICE_SHAPES_ITEM}
        socketPicks={{ kind: 'readonly', picks: new Map([[socketKey, pick]]) }}
      />,
      [toSetDetail(apiFixture(ethereal) as ApiSetDetail)],
    )
    expect(setBands(container)).toEqual([`set-${ethereal.slug}`])
    const retry = await screen.findByRole('button', { name: 'Retry' })
    expect(setBands(container)).toEqual([`set-${ethereal.slug}`])
    await userEvent.click(retry)
    await waitFor(() =>
      expect(setBands(container)).toEqual([`set-${escalation.slug}`, `set-${ethereal.slug}`]),
    )
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    expect(requests.mock.calls.map(([input]) => new URL(String(input)).pathname)).toEqual(
      Array(2).fill(`/v1/sets/${escalation.slug}`),
    )
  })

  it('opens a piece from the set row on the same stack as the set band', async () => {
    const onOpenItem = vi.fn()
    const { container } = render(
      <QueryClientProvider client={new GalleryQueryClient()}>
        <HoverCardProvider>
          <Card
            item={filled}
            socketPicks={{ kind: 'readonly', picks: new Map([['socket-1', shared]]) }}
            onOpenItem={onOpenItem}
          />
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    const piece = GALLERY_SETS[0].items[0]
    for (const key of ['socket-1/set-0', storm]) {
      const row = container.querySelector<HTMLElement>(`[data-row-key="${key}"]`)!
      fireEvent.mouseEnter(row.querySelector('.resources-hover-anchor') ?? row)
      const card = await screen.findByRole('dialog')
      fireEvent.click(within(card).getByText(piece.name))
      expect(onOpenItem).toHaveBeenCalledWith(piece.slug, piece.name)
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      onOpenItem.mockClear()
    }
  })
  it('marks just the picked set tier effects named by the matching choice', async () => {
    const specimen = GALLERY_SPECIMENS.find(
      (specimen) => specimen.title === 'Picked choice matching Bonuses and Set',
    ) as GalleryItemSpecimen
    const { container } = render(
      <QueryClientProvider client={new GalleryQueryClient()}>
        <Card
          item={filled}
          itemMatch={specimen.itemMatch}
          matchParameters={specimen.matchParameters}
          socketPicks={{ kind: 'readonly', picks: GALLERY_FILLED_SOCKET_PICKS }}
        />
      </QueryClientProvider>,
    )
    const band = container.querySelector<HTMLElement>(`[data-row-key="${storm}"]`)!
    expect(band).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(band)
    const evidence = specimen.itemMatch!.craftingSlots.flatMap(
      (slot) => slot.first.matched.setTiers,
    )
    const expected = GALLERY_SETS[0].tiers.flatMap((tier) =>
      tier.effects.map((_, index) =>
        evidence.some(
          (match) =>
            match.setSlug === GALLERY_SETS[0].slug &&
            match.tier === tier.equippedCount &&
            match.effects.includes(index),
        ),
      ),
    )
    expect(expected).toContain(true)
    expect(
      [
        ...container.querySelectorAll(`[data-row-key^="${storm}-tier-"] .resources-effect-name`),
      ].map((name) => !!name.querySelector('mark')),
    ).toEqual(expected)
  })
})

it.each([
  { name: 'no sets', response: capturedNecklace, sets: [] },
  { name: 'one set', response: capturedRing, sets: [capturedSet] },
  { name: 'two sets', response: capturedTwoSetItem, sets: [capturedCaptainSet, capturedDevilSet] },
])(
  'keeps $name and every tier in API order identically in pane and hover',
  async ({ response, sets }) => {
    const item = toItem(response as ApiItemDetail)
    expect(sets.map((set) => set.slug)).toEqual(item.sets.map((set) => set.slug))
    const setDetails = sets.map((set) => toSetDetail(set as ApiSetDetail))
    const expandedRowsByCard: string[][] = []
    const consoleError = vi.spyOn(console, 'error')
    try {
      for (const Card of [ItemDetailCard, ItemHoverCard]) {
        const { container, unmount } = renderWithSets(
          <HoverCardProvider>
            <Card item={item} />
          </HoverCardProvider>,
          [...setDetails].reverse(),
        )
        const headings = Array.from(container.querySelectorAll<HTMLElement>('.ledger-row--heading'))
        expect(
          headings.map((heading) => heading.querySelector('.resources-set-name')?.textContent),
        ).toEqual(sets.map((set) => set.name))
        for (const heading of headings) {
          expect(heading).toHaveAttribute('aria-expanded', 'false')
          await userEvent.click(heading)
          expect(heading).toHaveAttribute('aria-expanded', 'true')
        }
        expect(
          Array.from(
            container.querySelectorAll('.ledger-row--subheading[data-row-key^="set-"]'),
            (row) => row.textContent,
          ),
        ).toEqual(sets.flatMap((set) => set.tiers.map((tier) => `${tier.equipped_count} pieces`)))
        const rows = Array.from(container.querySelectorAll('.resources-effect-ledger .ledger-row'))
        const firstSetIndex = rows.findIndex((row) => row.classList.contains('ledger-row--heading'))
        const setRows = firstSetIndex === -1 ? [] : rows.slice(firstSetIndex)
        expect(
          setRows.flatMap((row) =>
            Array.from(row.querySelectorAll('.resources-effect-name'), (name) => name.textContent),
          ),
        ).toEqual(
          sets.flatMap((set) =>
            set.tiers.flatMap((tier) => tier.effects.map((effect) => effect.name)),
          ),
        )
        expandedRowsByCard.push(setRows.map((row) => row.textContent ?? ''))
        unmount()
      }
      expect(expandedRowsByCard[0]).toEqual(expandedRowsByCard[1])
      expect(consoleError).not.toHaveBeenCalled()
    } finally {
      consoleError.mockRestore()
    }
  },
)
it('places hover quest metadata in the shared source row', () => {
  const { container } = render(<ItemHoverCard item={toItem(capturedTwoSetItem as ApiItemDetail)} />)
  const row = Array.from(container.querySelectorAll('.resources-item-source-row')).find((row) =>
    row.textContent?.includes('Tavern Brawl'),
  )!
  const lines = row.querySelectorAll('.resources-item-source-details')
  expect(lines).toHaveLength(1)
  const quest = capturedTwoSetItem.quests.find((quest) => quest.name === 'Tavern Brawl')!
  expect(lines[0]).toHaveTextContent('End chest')
  expect(row.querySelector('.resources-item-source-level')).toHaveTextContent(
    `Level ${quest.level} / ${quest.epic_level}`,
  )
  expect(row.querySelector('.resources-item-source-location')).toHaveTextContent(
    `${quest.pack.name} › ${quest.patron.name}`,
  )
  expect(row.querySelector('span:empty')).toBeNull()
})
it.each(pricedItems)(
  'keeps $name priced source details identical in pane and hover',
  (response) => {
    const firstLine = response.vendors[0].price[0]
    const firstLabel = `${firstLine.quantity} × ${firstLine.name}`
    const detailsByCard: string[][] = []
    for (const Card of [ItemDetailCard, ItemHoverCard]) {
      const { container, unmount } = render(<Card item={toItem(response as ApiItemDetail)} />)
      const price = [...container.querySelectorAll('.cost-line')].find(
        (line) => line.textContent === firstLabel,
      )!
      expect(price.closest('.resources-item-source-details')).not.toBeNull()
      expect(
        price.closest('.resources-item-source-row')?.querySelector('span:empty') ?? null,
      ).toBeNull()
      const details = price.closest('.resources-item-source-row')!
      expect(details.textContent!.indexOf('Sold by')).toBeLessThan(
        details.textContent!.indexOf(firstLabel),
      )
      detailsByCard.push(
        Array.from(
          details.querySelectorAll('.resources-item-source-details'),
          (row) => row.textContent,
        ),
      )
      unmount()
    }
    expect(detailsByCard[0]).toEqual(detailsByCard[1])
  },
)
