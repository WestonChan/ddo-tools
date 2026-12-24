import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { FilterOption } from '../../../../components'
import type { ApiEffectDetail } from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import { GalleryQueryClient } from '../../dev/GalleryQueryClient'
import groupResponse from '../../queries/fixtures/effect-charisma-skills.json'
import mightyResponse from '../../queries/fixtures/effects-page-mighty.json'
import { effectVocabularyQueryOptions } from '../../queries/itemFilterVocabularies'
import { EMPTY_ITEM_FILTERS, ITEM_LIST_FILTERS } from '../../queries/itemList'
import { effectDetailQueryOptions } from '../../queries/useItems'
import { FILTER_OPTION_CARDS } from '../filterOptionCards'
import { BonusDetailCard, BonusHoverCard } from './BonusDetailCard'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
afterEach(cleanup)

const groupDetail = apiFixture(groupResponse) as ApiEffectDetail
const matchedAlias = mightyResponse.effects[0].matched_alias

function renderWithGroupDetail(card: ReactNode): HTMLElement {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  client.setQueryData(effectDetailQueryOptions(groupDetail.slug).queryKey, groupDetail)
  return render(<QueryClientProvider client={client}>{card}</QueryClientProvider>).container
}

it('names the matched alias once in the pane and in the hover card', () => {
  const container = renderWithGroupDetail(
    <>
      <BonusDetailCard detailSlug={groupDetail.slug} matchedAlias={matchedAlias} />
      <BonusHoverCard detailSlug={groupDetail.slug} matchedAlias={matchedAlias} />
    </>,
  )
  const sections = [...container.querySelectorAll('[data-section-key="matched-alias"]')]
  expect(sections).toHaveLength(2)
  for (const section of sections) expect(section).toHaveTextContent(`Also called${matchedAlias}`)
})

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
    const rows = [...container.querySelectorAll('[data-section-key="stats"] .resources-hover-row')]
    expect(rows.map((row) => row.textContent)).toEqual([
      `${firstBonus.target}, Insight`,
      ...groupDetail.bonuses.slice(1).map((bonus) => bonus.target),
    ])
    expect(rows[0].querySelectorAll('.separated-facts__separator')).toHaveLength(1)
    unmount()
  }
})

it.each([undefined, null])('adds nothing when the matched alias is %s', (absentAlias) => {
  renderWithGroupDetail(<BonusHoverCard detailSlug={groupDetail.slug} matchedAlias={absentAlias} />)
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
        {FILTER_OPTION_CARDS.bonus.render(option)}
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
