import { ItemDetailCard, ItemHoverCard, BonusDetailCard, BonusHoverCard } from './ResourceCard'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createHoverCard,
  HoverCardProvider,
  useHoverCard,
  type FilterOption,
} from '../../../../components'
import { tapPinKey } from '../../../../test/tapPinKey'

import commandItem from '../../queries/fixtures/item-absolute-judgement.json'
import necklace from '../../queries/fixtures/item-stolen-necklace-level-25.json'
import { toEffect, toItem } from '../../queries/items'
import ringResponse from '../../queries/fixtures/item-adversion.json'
import type { ApiEffectDetail, ApiItemDetail, ServedEffect } from '../../../../lib/api'
import { apiFixture, effectDetailFixture } from '../../../../test/apiFixture'
import { GalleryQueryClient } from '../../dev/GalleryQueryClient'
import statResponse from '../../queries/fixtures/effect-abjuration-focus.json'
import groupResponse from '../../queries/fixtures/effect-charisma-skills.json'
import mightyResponse from '../../queries/fixtures/effects-page-mighty.json'
import { effectVocabularyQueryOptions } from '../../queries/itemFilterVocabularies'
import { EMPTY_ITEM_FILTERS, ITEM_LIST_FILTERS } from '../../queries/itemList'
import { effectDetailQueryOptions } from '../../queries/useItems'
import { filterOptionCard } from '../filterOptionCards'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const groupDetail = effectDetailFixture(apiFixture(groupResponse))
const matchedAlias = mightyResponse.effects[0].matched_alias

function renderWithEffectDetail(
  card: ReactNode,
  detail: ApiEffectDetail = groupDetail,
): HTMLElement {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  client.setQueryData(effectDetailQueryOptions(detail.slug).queryKey, detail)
  return render(<QueryClientProvider client={client}>{card}</QueryClientProvider>).container
}

const ring = apiFixture(ringResponse) as ApiItemDetail
const effectPage = 'https://ddowiki.com/page/Skills#Charisma'

function WikiCardAnchor({
  kind,
  children,
}: {
  kind: string
  children: ReactNode
}): React.JSX.Element {
  const anchor = useHoverCard(createHoverCard({ kind, delayMs: 0, render: () => children }))
  return <button {...anchor.actingProps}>Open card</button>
}

it.each([
  ...[ring.wiki_url, null].map((wikiUrl) => {
    const item = toItem({ ...ring, wiki_url: wikiUrl })
    return {
      kind: 'item',
      name: ring.name,
      href: wikiUrl ?? `https://ddowiki.com/page/${ring.name.replaceAll(' ', '_')}`,
      pane: <ItemDetailCard item={item} />,
      hover: <ItemHoverCard item={item} />,
      detail: groupDetail,
    }
  }),
  ...[effectPage, null, undefined, ''].map((wikiUrl) => ({
    kind: 'enchantment',
    name: groupDetail.name,
    href: wikiUrl || null,
    pane: <BonusDetailCard detailSlug={groupDetail.slug} />,
    hover: <BonusHoverCard detailSlug={groupDetail.slug} />,
    detail: { ...groupDetail, wiki_url: wikiUrl },
  })),
])(
  'agrees on the pane icon and W for $kind with page $href (case %#)',
  async ({ kind, name, href, pane, hover, detail }) => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const container = renderWithEffectDetail(
      <HoverCardProvider>
        {pane}
        <WikiCardAnchor kind={kind}>{hover}</WikiCardAnchor>
      </HoverCardProvider>,
      detail,
    )
    const heading = container.querySelector('.detail-card__name')!
    expect(heading).toHaveTextContent(name)
    expect(heading.querySelector('a')).toBeNull()
    const icon = container.querySelector('.detail-card__name-row a')
    expect(icon?.getAttribute('href') ?? null).toBe(href)
    if (href) expect(icon).toHaveAccessibleName(`Open ${name} on DDO Wiki`)
    fireEvent.mouseEnter(screen.getByText('Open card'))
    const card = await screen.findByRole('dialog')
    tapPinKey(document)
    expect(card.querySelector('.detail-card__name-row a')).toBeNull()
    expect(card.querySelector('.detail-card__name')).toHaveTextContent(name)
    expect(fireEvent.keyDown(card, { key: 'w' })).toBe(!href)
    expect(open.mock.calls.map(([url]) => url)).toEqual(icon ? [icon.getAttribute('href')] : [])
  },
)

it('names the matched alias once in the pane and in the hover card', () => {
  const container = renderWithEffectDetail(
    <>
      <BonusDetailCard detailSlug={groupDetail.slug} matchedAlias={matchedAlias} />
      <BonusHoverCard detailSlug={groupDetail.slug} matchedAlias={matchedAlias} />
    </>,
  )
  const sections = [...container.querySelectorAll('[data-section-key="matched-alias"]')]
  expect(sections).toHaveLength(2)
  for (const section of sections) expect(section).toHaveTextContent(`Also called${matchedAlias}`)
})

const command = apiFixture(commandItem).effects.find((line) => line.effect.slug === 'command')!
const charisma = apiFixture(necklace).effects[0]

for (const [variant, Card] of [
  ['pane', BonusDetailCard],
  ['hover', BonusHoverCard],
] as const) {
  it(`omits Type and the category for a stat opened by slug in the ${variant}`, () => {
    const stat = effectDetailFixture(apiFixture(statResponse))
    const container = renderWithEffectDetail(<Card detailSlug={stat.slug} />, stat)
    expect(container.querySelector('.detail-card__name')).toHaveTextContent(stat.name)
    expect(screen.queryByText('Type')).toBeNull()
    expect(container).not.toHaveTextContent(statResponse.category)
  })

  it(`links the group, each member and the single stat once in the ${variant}`, () => {
    const effect = toEffect(command as ServedEffect, 0)
    const container = renderWithEffectDetail(<Card effect={effect} />)
    const stats = container.querySelector('[data-section-key="granted-stats"]')!
    const names = [
      command.bonuses[0].group!.name,
      ...command.bonuses.map((bonus) => bonus.stat.name),
    ]
    expect(
      [...stats.querySelectorAll('[data-toggles-card]')].map((name) => name.textContent),
    ).toEqual(names)
    expect(stats.querySelectorAll('[tabindex="0"]')).toHaveLength(names.length)
  })

  it(`links every referenced filter target in the ${variant}`, () => {
    const container = renderWithEffectDetail(<Card detailSlug={groupDetail.slug} />)
    const stats = container.querySelector('[data-section-key="granted-stats"]')!
    expect(
      [...stats.querySelectorAll('[data-toggles-card]')].map((name) => name.textContent),
    ).toEqual(groupResponse.bonuses.map((bonus) => bonus.target.name))
    expect(stats.querySelectorAll('[tabindex="0"]')).toHaveLength(groupResponse.bonuses.length)
    expect(fetch).not.toHaveBeenCalled()
  })

  it(`uses the slug for repeated and self stats and leaves strings plain in the ${variant}`, () => {
    const [bonus] = charisma.bonuses
    const other = command.bonuses.at(-1)!.stat
    const effect = toEffect(
      {
        ...charisma,
        bonuses: [
          { ...bonus, value: 2, bonus_type: 'Insight' },
          { ...bonus, stat: other.name },
          ...['Enhancement', 'Quality'].map((type) => ({
            ...bonus,
            bonus_type: type,
            stat: { ...other, name: charisma.name },
          })),
        ],
      } as ServedEffect,
      0,
    )
    const container = renderWithEffectDetail(<Card effect={effect} />)
    const rows = [...container.querySelectorAll('.resources-effect-ungrouped-bonus')]
    expect(rows.map((row) => row.querySelectorAll('[tabindex="0"]').length)).toEqual([0, 0, 1, 1])
    expect(rows[0]).toHaveTextContent('CharismaInsight+2')
    expect(rows[1]).toHaveTextContent(other.name)
    expect(
      rows.slice(2).map((row) => row.querySelector('[data-toggles-card]')?.textContent),
    ).toEqual([charisma.name, charisma.name])
  })
}

it('lists each stat of a group with its bonus type in the pane and in the hover card', () => {
  const [firstBonus] = groupDetail.bonuses
  const typedDetail = {
    ...groupDetail,
    bonuses: [{ ...firstBonus, bonus_type: 'Insight' }, ...groupDetail.bonuses.slice(1)],
  }
  for (const Card of [BonusDetailCard, BonusHoverCard]) {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
    client.setQueryData(effectDetailQueryOptions(typedDetail.slug).queryKey, typedDetail)
    const { container, unmount } = render(
      <QueryClientProvider client={client}>
        <Card detailSlug={typedDetail.slug} />
      </QueryClientProvider>,
    )
    const rows = [
      ...container.querySelectorAll(
        '[data-section-key="granted-stats"] .resources-enchantment-row',
      ),
    ]
    expect(rows.map((row) => row.textContent)).toEqual([
      `${firstBonus.target}Insight—`,
      ...groupDetail.bonuses.slice(1).map((bonus) => bonus.target),
    ])
    expect(rows[0].querySelector('.resources-bonus-empty')).toHaveTextContent('—')
    unmount()
  }
})

it.each([undefined, null])('adds nothing when the matched alias is %s', (absentAlias) => {
  renderWithEffectDetail(
    <BonusHoverCard detailSlug={groupDetail.slug} matchedAlias={absentAlias} />,
  )
  expect(screen.getByText(groupDetail.name)).toBeInTheDocument()
  expect(screen.queryByText('Also called')).toBeNull()
})

it('opens gallery options with and without a matched alias', () => {
  const client = new GalleryQueryClient()
  const vocabulary = client.getQueryData(effectVocabularyQueryOptions('').queryKey)!
  const { options } = ITEM_LIST_FILTERS.bonuses.optionSource.toOptionSet({
    shown: vocabulary,
    unsearched: vocabulary,
    values: EMPTY_ITEM_FILTERS,
  })
  const cardAliases = options.map((option: FilterOption) => {
    const { container, unmount } = render(
      <QueryClientProvider client={client}>
        {filterOptionCard(client, 'enchantment', option, () => options)?.render()}
      </QueryClientProvider>,
    )
    const alias =
      container.querySelector('[data-section-key="matched-alias"] p')?.textContent ?? null
    unmount()
    return alias
  })
  expect(cardAliases).toEqual(vocabulary.rows.map((row) => row.matchedAlias))
  expect(cardAliases).toContain(null)
  expect(cardAliases.some((alias) => alias !== null)).toBe(true)
  client.clear()
})
