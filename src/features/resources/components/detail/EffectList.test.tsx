import {
  type ItemMatch,
  toEffect,
  toItem,
  type Effect,
  type Item,
  type ResourceModifier,
} from '../../queries/items'
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  slugFromPathSegment,
  type Slug,
  type ServedEffect,
  type ServedEffectDetail,
  type ApiItemDetail,
  type ApiSetDetail,
} from '../../../../lib/api'
import { apiFixture, effectDetailFixture } from '../../../../test/apiFixture'
import { cardNameIn } from '../../../../test/cardNameIn'
import { render } from '../../../../test/renderWithQueryClient'
import { HoverCardProvider, StructuredDetailCard, detailCardSection } from '../../../../components'

import blueChoices from '../../queries/fixtures/augments-picker-blue.json'
import { effectLines, setTiers, bonusStats } from './enchantmentRows'
import { EnchantmentRowsView } from './ResourceCardViews'
import capturedItemResponse from '../../queries/fixtures/item-stolen-necklace-level-25.json'
import capturedWeaponResponse from '../../queries/fixtures/item-greatsword-of-the-fallen-age.json'
import capturedShieldResponse from '../../queries/fixtures/item-tower-shield-of-the-fallen-age.json'
import capturedArmorResponse from '../../queries/fixtures/item-beholder-plate-armor.json'
import capturedRiposteDetailResponse from '../../queries/fixtures/effect-riposte.json'
import capturedCharismaDetailResponse from '../../queries/fixtures/effect-charisma.json'
import capturedDefaultItemResponse from '../../queries/fixtures/item-docent-of-shadow-level-8.json'
import capturedDefaultDetailResponse from '../../queries/fixtures/effect-false-life.json'
import capturedConstantItemResponse from '../../queries/fixtures/item-1-quarterstaff-of-lesser-halfling-bane.json'
import capturedConstantDetailResponse from '../../queries/fixtures/effect-curse-of-weakness.json'
import capturedSetResponse from '../../queries/fixtures/set-devoted-heart.json'
import capturedLargerSetResponse from '../../queries/fixtures/set-adherent-of-the-mists-set-heroic.json'
import capturedGroupAugmentResponse from '../../queries/fixtures/augment-eldritch-rune-of-skill--charisma.json'
import capturedMixedGroupItemResponse from '../../queries/fixtures/item-absolute-judgement.json'

import { toSetDetail, type SetDetail } from '../../queries/sets'
import { EffectListFullView, EffectListBriefView } from './EffectList'
import { EFFECT_LINE_COLUMNS } from './effectLineColumns'
import { itemEffectRows, setEffectRows, itemSlotRows, socketChoiceRows } from './effectRows'
import {
  GALLERY_CHOICE_SHAPES,
  GALLERY_CHOICE_SHAPES_ITEM,
  galleryItemBySlug,
  gallerySlug,
} from '../../dev/galleryItems'

const capturedItem = apiFixture(capturedItemResponse)
const capturedWeapon = apiFixture(capturedWeaponResponse)
const capturedShield = apiFixture(capturedShieldResponse)
const capturedArmor = apiFixture(capturedArmorResponse)
const capturedRiposteDetail = apiFixture(capturedRiposteDetailResponse)
const capturedCharismaDetail = apiFixture(capturedCharismaDetailResponse)
const capturedDefaultItem = apiFixture(capturedDefaultItemResponse)
const capturedDefaultDetail = apiFixture(capturedDefaultDetailResponse)
const capturedConstantItem = apiFixture(capturedConstantItemResponse)
const capturedConstantDetail = apiFixture(capturedConstantDetailResponse)
const capturedSet = apiFixture(capturedSetResponse)
const capturedLargerSet = apiFixture(capturedLargerSetResponse)
const capturedTextOnlyItem = apiFixture(capturedWeaponResponse)
const capturedGroupAugment = apiFixture(capturedGroupAugmentResponse)
const capturedMixedGroupItem = apiFixture(capturedMixedGroupItemResponse)

function EffectList({
  item,
  itemName = '',
  effects,
  modifiers = [],
  setDetail,
  itemMatch = null,
  variant = 'pane',
  onOpenItem,
}: {
  item?: Item
  itemName?: string
  effects: Effect[]
  modifiers?: ResourceModifier[]
  setDetail?: SetDetail | null
  itemMatch?: ItemMatch | null
  variant?: 'pane' | 'hover'
  onOpenItem?: (slug: Slug, name: string) => void
}): React.JSX.Element {
  const itemRows = [
    ...itemEffectRows({
      item,
      effects,
      itemName,
      modifiers,
      itemMatch,
      onOpenItem,
    }),
    ...(setDetail ? setEffectRows(setDetail, itemMatch, onOpenItem) : []),
  ]
  const sections = [
    ...(itemRows.length
      ? [
          detailCardSection({
            key: 'effects',
            heading: 'Enchantments',
            entries: itemRows,
            FullView: EffectListFullView,
            BriefView: EffectListBriefView,
          }),
        ]
      : []),
  ]
  return (
    <StructuredDetailCard
      variant={variant}
      kicker="Item"
      name="Item"
      facts={[]}
      sections={sections}
    />
  )
}

let effectWikiUrl: string | null = null
let effectDetail: ServedEffectDetail | null = null
vi.mock('../../queries/useItems', () => ({
  isEffectReady: () => true,
  isDetailQueryReady: () => false,
  setDetailQueryOptions: (slug: Slug) => ({
    queryKey: ['sets', 'detail', slug],
    queryFn: () => new Promise(() => {}),
  }),
  useEffectDetail: (_path: string, isEnabled = true) => ({
    data: isEnabled
      ? effectDetailFixture(
          effectDetail ?? {
            ...capturedCharismaDetail,
            kind: 'effect',
            wiki_url: effectWikiUrl,
            bonuses: [],
            damage: [],
          },
        )
      : undefined,
  }),
  useSet: () => ({ isPending: true }),
}))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  effectWikiUrl = null
  effectDetail = null
})

function itemEffect(): Effect {
  return toEffect(capturedItem.effects[0] as ServedEffect, 0)
}

function renderEffects(effects: Effect[], matchedEffects: number[] = []): void {
  render(
    <HoverCardProvider>
      <EffectList
        effects={effects}
        itemMatch={
          matchedEffects.length
            ? {
                effects: matchedEffects,
                sets: [],
                setTiers: [],
                effectNames: [],
                reasons: [],
                search: null,
                augmentSockets: [],
                craftingSlots: [],
                randomEffects: [],
              }
            : null
        }
      />
    </HoverCardProvider>,
  )
}

it('shows the effect name in the sortable cell and its verbose name and description on hover', () => {
  vi.useFakeTimers()
  renderEffects([itemEffect()])
  const row = screen.getByRole('row', { name: /Charisma Enhancement \+8/ })
  expect(within(row).getByText('Charisma').parentElement).toHaveClass('resources-effect-name')
  expect(within(row).queryByText('Charisma +8')).toBeNull()
  fireEvent.mouseEnter(cardNameIn(row))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  const verbose = within(card).getByText('Charisma +8')
  const stat = card.querySelector('.resources-effect-ungrouped-bonus')!
  const description = within(card).getByText('Passive: +8 Enhancement bonus to Charisma.')
  expect(card.querySelector('.detail-card__name')!.compareDocumentPosition(description) & 4).toBe(4)
  expect(verbose.compareDocumentPosition(stat) & 4).toBe(4)
  expect(description.compareDocumentPosition(verbose) & 4).toBe(4)
})

it.each(['pane', 'hover'] as const)(
  'opens an enchantment’s card from its name and nothing else on its row in the %s',
  (variant) => {
    vi.useFakeTimers()
    render(
      <HoverCardProvider>
        <EffectList variant={variant} effects={[itemEffect()]} />
      </HoverCardProvider>,
    )
    const row = screen.getByRole('row', { name: /Charisma Enhancement \+8/ })
    const [nameCell, typeCell, valueCell] = within(row).getAllByRole('cell')
    for (const place of [row, nameCell, typeCell, valueCell, within(row).getByText('+8')]) {
      fireEvent.mouseEnter(place)
      act(() => vi.runAllTimers())
      expect(screen.queryByRole('dialog')).toBeNull()
      fireEvent.mouseLeave(place)
    }
    const name = within(row).getByText('Charisma')
    expect(name).toHaveClass('resources-hover-anchor')
    fireEvent.mouseEnter(name)
    act(() => vi.advanceTimersByTime(120))
    expect(screen.getByRole('dialog')).toHaveTextContent('Charisma +8')
    fireEvent.click(name)
    expect(screen.queryByRole('dialog')).toBeNull()
  },
)

it('shows a captured text-only effect name and keeps its prose on hover', () => {
  vi.useFakeTimers()
  const effect = toEffect(capturedTextOnlyItem.effects[0] as ServedEffect, 0)
  renderEffects([effect])
  const row = screen.getByRole('row', { name: /Anarchic Blast 3/ })
  expect(within(row).getByText('Anarchic Blast 3')).toBeInTheDocument()
  fireEvent.mouseEnter(cardNameIn(row))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  expect(within(card).getAllByText('Anarchic Blast 3')).toHaveLength(1)
  expect(card).toHaveTextContent('This weapon is a chaotic conduit')
})

it.each([
  toEffect(
    apiFixture(blueChoices)
      .augments.flatMap((gem) => gem.effects as ServedEffect[])
      .find((effect) => effect.effect?.slug === capturedRiposteDetail.slug)!,
    0,
  ),
  toEffect(capturedTextOnlyItem.effects[0] as ServedEffect, 0),
])('shares the ledger cells for $name with augment, set and applicable stat rows', (effect) => {
  const originName = capturedSet.name
  const { container } = render(
    <HoverCardProvider>
      <EffectList effects={[effect]} />
      <EnchantmentRowsView entries={effectLines([effect], originName)} />
      <EnchantmentRowsView
        entries={setTiers([{ effects: [effect], equippedCount: 2 }], originName)}
      />
      <EnchantmentRowsView entries={bonusStats(effect, undefined)} />
    </HoverCardProvider>,
  )
  const cells = (row: Element): string[] =>
    Array.from(
      row.querySelectorAll(
        '.resources-effect-name,.resources-effect-type,.resources-effect-value,.resources-bonus-empty',
      ),
      (cell) => cell.tagName + '.' + cell.className,
    )
  const ledger = container.querySelector('.ledger-row')!
  expect(cells(ledger)).toHaveLength(3)
  const rows = container.querySelectorAll('.hover-card-row:not(.resources-set-tier)')
  expect(rows).toHaveLength(2 + effect.bonuses.length)
  for (const row of rows) {
    expect(cells(row)).toEqual(cells(ledger))
    expect(row.querySelectorAll('.resources-bonus-empty')).toHaveLength(
      Number(!effect.bonusType) + Number(effect.value === null),
    )
  }
})

it('draws the same Type cell in full and stacked item and choice rows', () => {
  const column = EFFECT_LINE_COLUMNS.find(({ key }) => key === 'type')!
  if (!column.stacked || !('render' in column.stacked)) throw new Error('Missing stacked Type cell')
  const choices = GALLERY_CHOICE_SHAPES.flatMap(
    ({ pick }) =>
      socketChoiceRows(pick, null, { itemName: GALLERY_CHOICE_SHAPES_ITEM.name }).lineRows,
  )
  const effects = itemEffectRows({
    effects: [itemEffect(), toEffect(capturedTextOnlyItem.effects[0] as ServedEffect, 0)],
  })
  const slot = itemSlotRows(GALLERY_CHOICE_SHAPES_ITEM).find((row) => row.socket)!
  const set = choices.find((row) => row.choicePart === 'set')!
  expect(effects[0].type).toBeTruthy()
  expect(effects[1].type).toBeNull()
  expect(set.type).toBe('Set bonus')
  for (const row of [...effects, slot, ...choices]) {
    const { container, unmount } = render(
      <>
        <div>{column.render(row)}</div>
        <div>{column.stacked.render(row)}</div>
      </>,
    )
    const [full, stacked] = container.children
    expect(full.textContent, row.name).toBe(row.socket ? '' : row.type || '—')
    expect.soft(stacked.innerHTML, row.name).toBe(full.innerHTML)
    unmount()
  }
})

it('shows dashes in the type and value columns of a text-only effect', () => {
  const effect = toEffect(capturedTextOnlyItem.effects[0] as ServedEffect, 0)
  const view = render(
    <HoverCardProvider>
      <EffectList effects={[effect]} />
    </HoverCardProvider>,
  )
  const row = screen.getByRole('row', { name: /Anarchic Blast 3/ })
  expect(
    within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent),
  ).toEqual(['Anarchic Blast 3', '—', '—'])
  expect(within(row).getAllByText('—')).toHaveLength(2)
  view.rerender(
    <HoverCardProvider>
      <EffectList effects={[effect]} variant="hover" />
    </HoverCardProvider>,
  )
  expect(screen.getByText('Anarchic Blast 3').closest('.ledger-row')).toHaveTextContent(
    'Anarchic Blast 3——',
  )
})

it('sorts the Enchantment column by effect name rather than verbose name', () => {
  const first = {
    ...itemEffect(),
    slug: slugFromPathSegment('test-3000')!,
    name: 'Alpha',
    verboseName: 'Zeta Alpha',
  }
  const second = {
    ...itemEffect(),
    slug: slugFromPathSegment('test-3001')!,
    name: 'Zulu',
    verboseName: 'Alpha Zulu',
  }
  renderEffects([second, first])
  fireEvent.click(screen.getByRole('columnheader', { name: 'Enchantment' }))
  expect(
    screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.querySelector('.resources-effect-name')?.textContent),
  ).toEqual(['Alpha', 'Zulu'])
})

it('puts a weapon enhancement first, sorts it with effects, and never marks it as a Bonuses match', () => {
  const item = toItem(capturedWeapon as ApiItemDetail)
  render(
    <HoverCardProvider>
      <EffectList
        item={item}
        effects={item.effects}
        itemMatch={{
          effects: [],
          sets: [],
          setTiers: [],
          effectNames: [],
          reasons: [],
          search: null,
          augmentSockets: [],
          craftingSlots: [],
          randomEffects: [],
        }}
      />
    </HoverCardProvider>,
  )
  const enhancement = screen.getByRole('row', { name: 'Enhancement Bonus Enhancement +5' })
  expect(screen.getAllByRole('row')[1]).toBe(enhancement)
  expect(enhancement?.querySelector('mark')).toBeNull()
  expect(within(enhancement).getByText('+5')).toHaveClass('num')
  fireEvent.click(screen.getByRole('columnheader', { name: 'Enchantment' }))
  expect(screen.getAllByRole('row')[1]).toHaveTextContent('Aligned')
  expect(screen.getAllByRole('row').indexOf(enhancement)).toBeGreaterThan(1)
})

it('sorts a shield enhancement by Type and Value alongside its effects', () => {
  const item = toItem(capturedShield as ApiItemDetail)
  render(
    <HoverCardProvider>
      <EffectList item={item} effects={item.effects} />
    </HoverCardProvider>,
  )
  const enhancement = screen.getByRole('row', { name: 'Enhancement Bonus Enhancement +5' })
  fireEvent.click(screen.getByRole('columnheader', { name: 'Type' }))
  expect(screen.getAllByRole('row')[1]).toBe(enhancement)
  fireEvent.click(screen.getByRole('columnheader', { name: 'Value' }))
  expect(screen.getAllByRole('row').at(-1)).toBe(enhancement)
})

it('shows the enhancement title, weapon description and verbose line in hover order', () => {
  vi.useFakeTimers()
  const item = toItem(capturedWeapon as ApiItemDetail)
  render(
    <HoverCardProvider>
      <EffectList item={item} effects={item.effects} />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(
    cardNameIn(screen.getByRole('row', { name: 'Enhancement Bonus Enhancement +5' })),
  )
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  const title = within(card).getByText('Enhancement Bonus')
  const verbose = within(card).getByText('+5 Enhancement Bonus')
  const description = within(card).getByText('+5 enhancement bonus to attack and damage rolls.')
  expect(title.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(
    description.compareDocumentPosition(verbose) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
})

it('keeps the enhancement value associated with its source item on hover', () => {
  vi.useFakeTimers()
  const item = toItem(capturedWeapon as ApiItemDetail)
  render(
    <HoverCardProvider>
      <EffectList item={item} itemName={item.name} effects={item.effects} />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(
    cardNameIn(screen.getByRole('row', { name: 'Enhancement Bonus Enhancement +5' })),
  )
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  expect(card).toHaveTextContent(`From ${item.name}`)
  expect(within(card).getByText('+5')).toHaveTextContent('+5')
  expect(within(card).getByText('+5').closest('.detail-card__fact')).toHaveTextContent('Value')
  expect(card).toHaveTextContent('+5 enhancement bonus to attack and damage rolls.')
})

it('uses the shield and armor descriptions in enhancement hovers', () => {
  vi.useFakeTimers()
  for (const [captured, description] of [
    [capturedShield, '+5 enhancement bonus to Armor Class, attack and damage rolls.'],
    [capturedArmor, '+5 enhancement bonus to Armor Class.'],
  ] as const) {
    const item = toItem(captured as ApiItemDetail)
    const view = render(
      <HoverCardProvider>
        <EffectList item={item} effects={item.effects} />
      </HoverCardProvider>,
    )
    fireEvent.mouseEnter(
      cardNameIn(screen.getByRole('row', { name: 'Enhancement Bonus Enhancement +5' })),
    )
    act(() => vi.advanceTimersByTime(120))
    expect(screen.getByRole('dialog')).toHaveTextContent(description)
    view.unmount()
  }
})

it('folds set tiers by default, then shows the matching effect line when opened', () => {
  const set = toSetDetail(capturedSet as ApiSetDetail)
  render(
    <HoverCardProvider>
      <EffectList
        effects={[]}
        setDetail={set}
        itemMatch={{
          effects: [],
          sets: [],
          effectNames: [],
          reasons: [],
          search: null,
          augmentSockets: [],
          craftingSlots: [],
          randomEffects: [],
          setTiers: [{ setSlug: set.slug, tier: set.tiers[0].equippedCount, effects: [0] }],
        }}
      />
    </HoverCardProvider>,
  )
  const heading = screen.getByRole('row', { name: /Devoted Heart/ })
  expect(within(heading).queryByRole('button')).toBeNull()
  expect(heading?.querySelector('mark')).toBeNull()
  expect(heading).toHaveAttribute('aria-expanded', 'false')
  expect(heading).toHaveTextContent('Contains a match')
  expect(screen.queryByText('2 pieces')).toBeNull()
  fireEvent.click(heading)
  expect(heading).toHaveAttribute('aria-expanded', 'true')
  expect(heading).toHaveTextContent('Hide')
  expect(screen.getByText('2 pieces')).toBeInTheDocument()
  expect(
    screen.getByRole('row', { name: /Positive Spell Power/ })?.querySelector('mark'),
  ).not.toBeNull()
})

it('keeps the set name hover card on the open heading', () => {
  vi.useFakeTimers()
  const set = toSetDetail(capturedLargerSet as ApiSetDetail)
  render(
    <HoverCardProvider>
      <EffectList effects={[]} setDetail={set} />
    </HoverCardProvider>,
  )
  const heading = screen.getByRole('row', { name: /Adherent of the Mists/ })
  expect(heading).toHaveTextContent(
    `${set.tiers.reduce((count, tier) => count + tier.effects.length, 0)} bonuses`,
  )
  expect(screen.getAllByRole('row')).toHaveLength(2)
  fireEvent.mouseEnter(heading)
  act(() => vi.advanceTimersByTime(720))
  expect(screen.getByRole('dialog')).toHaveTextContent('Loading set…')
})

it('toggles a set from the roving row and sorts its opened effects within the tier', () => {
  const set = toSetDetail(capturedLargerSet as ApiSetDetail)
  render(
    <HoverCardProvider>
      <EffectList effects={[]} setDetail={set} />
    </HoverCardProvider>,
  )
  const heading = screen.getByRole('row', { name: /Adherent of the Mists/ })
  act(() => heading.focus())
  expect(heading).toHaveFocus()
  fireEvent.keyDown(heading, { key: 'Enter' })
  expect(heading).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByRole('row', { name: /5 pieces/ })).toHaveClass('ledger-row--subheading')
  fireEvent.click(screen.getByRole('columnheader', { name: 'Value' }))
  expect(
    screen
      .getAllByRole('row')
      .slice(3)
      .map((row) => row.querySelector('.resources-effect-value')?.textContent),
  ).toEqual(
    capturedLargerSet.tiers
      .flatMap((tier) => tier.effects)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
      .map((effect) => `+${effect.value}`),
  )
  fireEvent.keyDown(heading, { key: ' ' })
  expect(heading).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getAllByRole('row')).toHaveLength(2)
})

it('shows one rendered line for a single stat and its stat row on hover', () => {
  vi.useFakeTimers()
  renderEffects([itemEffect()], [0])
  const row = screen.getByRole('row', { name: /Charisma Enhancement \+8/ })
  expect(row).toHaveTextContent('Charisma')
  expect(row).toHaveTextContent('Enhancement')
  expect(row?.querySelector('mark')).not.toBeNull()
  fireEvent.mouseEnter(cardNameIn(row))
  act(() => vi.advanceTimersByTime(120))
  expect(within(screen.getByRole('dialog')).getAllByText('Charisma')).toHaveLength(2)
})

it('keeps the family name plain when its detail has a wiki URL', () => {
  vi.useFakeTimers()
  effectWikiUrl = 'https://ddowiki.com/page/Charisma'
  renderEffects([itemEffect()])
  fireEvent.mouseEnter(cardNameIn(screen.getByRole('row', { name: /Charisma Enhancement \+8/ })))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  expect(within(card).getByRole('heading', { name: 'Charisma' })).toBeVisible()
  expect(within(card).queryByRole('link')).toBeNull()
})

it('uses the detail kind for the hover card kicker', () => {
  vi.useFakeTimers()
  effectDetail = capturedCharismaDetail as ServedEffectDetail
  renderEffects([itemEffect()])
  fireEvent.mouseEnter(cardNameIn(screen.getByRole('row', { name: /Charisma Enhancement \+8/ })))
  act(() => vi.advanceTimersByTime(120))
  expect(
    screen.getByRole('dialog').querySelector('.detail-card__kicker-row .section-label'),
  ).toHaveTextContent('Enchantment')
})

it('keeps a multi-stat effect on one line and applies its served match position', () => {
  const effect = {
    ...itemEffect(),
    slug: slugFromPathSegment('test-200')!,
    name: 'Firestorm Lore',
    verboseName: 'Firestorm Lore +15%',
    bonuses: [
      {
        statName: 'Fire Lore',
        statSlug: null,
        statCategory: 'magical',
        bonusType: 'Insightful',
        value: 15,
        amountSource: 'owner' as const,
        scale: 1,
        group: null,
      },
      {
        statName: 'Air Lore',
        statSlug: null,
        statCategory: 'magical',
        bonusType: 'Insightful',
        value: 15,
        amountSource: 'owner' as const,
        scale: 1,
        group: null,
      },
    ],
  }
  renderEffects([effect], [0])
  expect(screen.getAllByRole('row', { name: /Firestorm Lore/ })).toHaveLength(1)
  expect(screen.getByRole('row', { name: /Firestorm Lore/ })?.querySelector('mark')).not.toBeNull()
})

it('keeps a captured group bonus on one line and reveals its member stats on hover', () => {
  vi.useFakeTimers()
  const groupEffect = capturedGroupAugment.effects.find(
    (effect) => effect.name === 'Charisma Skills',
  )
  expect(groupEffect).toBeDefined()
  renderEffects([toEffect(groupEffect as ServedEffect, 0)], [0])
  const row = screen.getByRole('row', { name: /Charisma Skills Exceptional \+6/ })
  expect(screen.getAllByRole('row', { name: /Charisma Skills Exceptional \+6/ })).toHaveLength(1)
  expect(row?.querySelector('mark')).not.toBeNull()
  fireEvent.mouseEnter(cardNameIn(row))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  expect(card).toHaveTextContent('Charisma Skills')
  for (const stat of [
    'Bluff',
    'Diplomacy',
    'Haggle',
    'Intimidate',
    'Perform',
    'Use Magic Device',
  ]) {
    expect(within(card).getByText(stat)).toBeInTheDocument()
  }
})

it('separates a captured grouped skill bonus from an ungrouped Hide penalty', () => {
  vi.useFakeTimers()
  const command = capturedMixedGroupItem.effects.find((effect) => effect.name === 'Command')
  expect(command).toBeDefined()
  renderEffects([toEffect(command as ServedEffect, 0)])
  fireEvent.mouseEnter(cardNameIn(screen.getByRole('row', { name: /Command/ })))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  const group = card.querySelector('.resources-effect-bonus-group')!
  expect(group).toHaveTextContent('Charisma Skills')
  expect(group).toHaveTextContent('Insight')
  expect(group).toHaveTextContent('+5')
  expect(group.querySelector('.resources-effect-group-member')).toHaveTextContent('Bluff')
  expect(group).not.toHaveTextContent('Hide')
  const ungrouped = card.querySelector('.resources-effect-ungrouped-bonus')!
  expect(ungrouped).toHaveTextContent('Hide')
  expect(ungrouped).toHaveTextContent('Penalty')
  expect(ungrouped).toHaveTextContent('-6')
  expect(group.compareDocumentPosition(ungrouped) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

it('keeps a text-only effect without a value or stat rows', () => {
  renderEffects([
    {
      ...itemEffect(),
      name: 'Supreme Good',
      verboseName: 'Supreme Good',
      value: null,
      bonuses: [],
      bonusType: null,
    },
  ])
  const row = screen.getByRole('row', { name: /Supreme Good/ })
  expect(row).toHaveTextContent('Supreme Good')
  expect(row).not.toHaveTextContent('+8')
})

it('shows a tier step on hover with a served match', () => {
  vi.useFakeTimers()
  const effect = {
    ...itemEffect(),
    name: 'Spell Lore II',
    tier: { group: 'Spell Lore', rank: 2 },
  }
  renderEffects([effect], [0])
  const row = screen.getByRole('row', { name: /Spell Lore II/ })
  fireEvent.mouseEnter(cardNameIn(row))
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getByRole('dialog')).toHaveTextContent('Spell Lore, Step 2')
})

it('explains rounded up and rounded down bonuses from explicit arithmetic inputs', () => {
  vi.useFakeTimers()
  effectDetail = {
    ...capturedRiposteDetail,
    bonuses: capturedRiposteDetail.bonuses.map((bonus, index) => ({
      ...bonus,
      scale: 0.5,
      rounding: index === 0 ? 'up' : 'down',
    })),
  } as ServedEffectDetail
  const effect = toEffect(
    {
      ...capturedRiposteDetail.items.items[0].line,
      value: 5,
      verbose_name: 'Riposte +5',
      description: null,
      bonuses: capturedRiposteDetail.items.items[0].line.bonuses.map((bonus, index) => ({
        ...bonus,
        scale: 0.5,
        amount_source: 'owner',
        value: index === 0 ? 3 : 2,
      })),
    } as ServedEffect,
    0,
  )
  renderEffects([effect])
  const row = screen.getByRole('row', { name: /Riposte/ })
  expect(within(row).getByLabelText('Calculated')).toBeInTheDocument()
  fireEvent.mouseEnter(cardNameIn(row))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  expect(card).toHaveTextContent('Riposte: half of 5, rounded up')
  expect(card).toHaveTextContent('Riposte: half of 5, rounded down')
  expect(card).toHaveTextContent('+3')
  expect(card).toHaveTextContent('+2')
  expect(
    [...card.querySelectorAll('.resources-effect-calculation')].map((line) => line.textContent),
  ).toEqual([expect.stringMatching(/^Calculated, .+/), expect.stringMatching(/^Calculated, .+/)])
  cleanup()
  render(<EffectList effects={[effect]} variant="hover" />)
  expect(screen.getByText('Riposte').closest('.ledger-row')).toHaveTextContent('≈')
})

it('explains a default amount and a fixed amount from captured effect lines', () => {
  vi.useFakeTimers()
  effectDetail = capturedDefaultDetail as ServedEffectDetail
  const defaultLine = capturedDefaultItem.effects.find(
    (entry) => entry.effect.slug === capturedDefaultDetail.slug,
  )
  expect(defaultLine).toBeDefined()
  renderEffects([toEffect(defaultLine as ServedEffect, 0)])
  fireEvent.mouseEnter(
    cardNameIn(screen.getByRole('row', { name: new RegExp(capturedDefaultDetail.name) })),
  )
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getByRole('dialog')).toHaveTextContent(
    `Uses the effect default (${capturedDefaultDetail.default_value})`,
  )
  cleanup()
  effectDetail = capturedConstantDetail as ServedEffectDetail
  const fixedLine = capturedConstantItem.effects.find((entry) => entry.name === 'Curse of Weakness')
  expect(fixedLine).toBeDefined()
  renderEffects([toEffect(fixedLine as ServedEffect, 0)])
  fireEvent.mouseEnter(cardNameIn(screen.getByRole('row', { name: /Curse of Weakness/ })))
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getByRole('dialog')).toHaveTextContent('Fixed at -1 by the effect')
})

it('explains a scaled effect default from explicit arithmetic inputs', () => {
  vi.useFakeTimers()
  effectDetail = {
    ...capturedRiposteDetail,
    default_value: 2,
    bonuses: capturedRiposteDetail.bonuses.map((bonus) => ({ ...bonus, scale: 0.5 })),
  } as ServedEffectDetail
  const effect = toEffect(
    {
      ...capturedRiposteDetail.items.items[0].line,
      value: 2,
      verbose_name: 'Riposte +2',
      description: null,
      bonuses: capturedRiposteDetail.items.items[0].line.bonuses.map((bonus) => ({
        ...bonus,
        scale: 0.5,
        amount_source: 'default',
        value: 1,
      })),
    } as ServedEffect,
    0,
  )
  renderEffects([effect])
  fireEvent.mouseEnter(cardNameIn(screen.getByRole('row', { name: /Riposte/ })))
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getByRole('dialog')).toHaveTextContent('half of 2 (effect default)')
})

it('renders effect damage underneath its line', () => {
  const effect = toEffect(
    {
      ...capturedItem.effects[0],
      name: 'Acid II',
      verbose_name: 'Acid II',
      bonuses: [],
      damage: [
        {
          trigger: 'On Hit',
          damage_type: 'Acid',
          dice_number: 1,
          dice_sides: 7,
          dice_bonus: 1,
          amount_from: 1,
          scale: 1,
        },
      ],
    } as ServedEffect,
    0,
  )
  renderEffects([effect])
  const row = screen.getByRole('row', { name: /Acid II/ })
  expect(within(row).getByText('On Hit: 1d7+1 Acid')).toBeInTheDocument()
})

it('bands set tier effect lines after the item and keeps the value column sortable', async () => {
  const set = toSetDetail(capturedSet as ApiSetDetail)
  render(
    <HoverCardProvider>
      <EffectList
        effects={[itemEffect()]}
        setDetail={set}
        itemMatch={{
          effects: [],
          sets: [],
          effectNames: [],
          reasons: [],
          search: null,
          augmentSockets: [],
          craftingSlots: [],
          randomEffects: [],
          setTiers: [{ setSlug: set.slug, tier: set.tiers[0].equippedCount, effects: [0] }],
        }}
      />
    </HoverCardProvider>,
  )
  expect(screen.getByText('Devoted Heart')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('row', { name: /Devoted Heart/ }))
  expect(screen.getByText('2 pieces')).toBeInTheDocument()
  expect(
    screen.getByRole('row', { name: /Positive Spell Power/ })?.querySelector('mark'),
  ).not.toBeNull()
  fireEvent.click(screen.getByRole('columnheader', { name: /Value/ }))
  expect(screen.getByRole('row', { name: /Positive Spell Power/ })).toBeInTheDocument()
})

it('opens the item’s own enchantments from their line, which stays under the fifth row', () => {
  const item = galleryItemBySlug(gallerySlug('enchanted-ring'))
  const { container } = render(
    <HoverCardProvider>
      <EffectList
        variant="hover"
        item={item}
        effects={item.effects}
        setDetail={toSetDetail(capturedSet as ApiSetDetail)}
      />
    </HoverCardProvider>,
  )
  const rowCount = item.effects.length + 1
  const ledger = container.querySelector<HTMLElement>('.resources-effect-ledger')!
  const rows = (): Element[] => [...ledger.querySelectorAll('.ledger-row')]
  expect(rows()).toHaveLength(5)
  const control = within(ledger).getByRole('button', { name: `+${rowCount - 5} more` })
  fireEvent.click(control)
  expect(rows()).toHaveLength(rowCount)
  expect(control).toHaveTextContent('Show less')
  expect(rows()[4].compareDocumentPosition(control)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(control.compareDocumentPosition(rows()[5])).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(ledger.querySelectorAll('.ledger-table')).toHaveLength(1)
  const setBand = screen.getByRole('row', { name: new RegExp(capturedSet.name) })
  fireEvent.click(setBand)
  expect(setBand).toHaveAttribute('aria-expanded', 'true')
  expect(rows()).toHaveLength(rowCount)
  fireEvent.click(control)
  expect(rows()).toHaveLength(5)
})
