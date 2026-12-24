import { afterEach, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  render as renderComponent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '../../../test/renderWithQueryClient'
import { API_HTTP_ERROR, ApiError } from '../../../lib/api'
import { DeclaredFilterChipRow } from './DeclaredFilterChipRow'
import { filterOptionSource, type DeclaredFilter } from './filterOptionSources'
import { FilteredListErrorNotice } from './FilteredListErrorNotice'
import { namedByFacts } from '../../../test/matchingFacts'

interface Values {
  tags: string[]
}
const declarations: DeclaredFilter<Values>[] = [
  {
    key: 'tags',
    kind: 'multi',
    parameter: 'tag',
    label: 'Tags',
    optionSource: filterOptionSource<Values, string[]>({
      request: { path: '/v1/tags', parameters: {} },
      restoredLabelSource: 'value',
      queryOptions: () => ({ queryKey: ['tags'], queryFn: async () => [] }),
      toOptionSet: () => ({ options: [] }),
    }),
  },
]

function Notice({ error }: { error: unknown }): React.JSX.Element {
  const [values, setValues] = useState<Values>({ tags: ['stale', 'kept'] })
  return (
    <>
      <FilteredListErrorNotice
        error={error}
        declarations={declarations}
        values={values}
        onChange={setValues}
      >
        <p>Ordinary notice</p>
      </FilteredListErrorNotice>
      <p aria-label="Saved tags">{values.tags.join(', ')}</p>
    </>
  )
}

afterEach(cleanup)

it('names the rejected value and offers only its removal', async () => {
  render(
    <StrictMode>
      <Notice
        error={
          new ApiError(API_HTTP_ERROR, 400, 'Bad request', {
            responseErrorText: 'unknown tag "stale"; accepted values: kept',
          })
        }
      />
    </StrictMode>,
  )
  const notice = within(screen.getByRole('status'))
  expect(notice.getByText('Tags: "stale" is no longer in the game data.')).toBeInTheDocument()
  expect(
    notice.getByText('It was renamed or removed since you saved this filter.'),
  ).toBeInTheDocument()
  expect(notice.getAllByRole('button')).toHaveLength(1)
  expect(notice.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
  expect(notice.queryByRole('link')).not.toBeInTheDocument()
  expect(screen.queryByText('Ordinary notice')).not.toBeInTheDocument()
  await userEvent.click(notice.getByRole('button', { name: 'Remove from Tags' }))
  expect(screen.getByLabelText('Saved tags')).toHaveTextContent(/^kept$/)
  expect(screen.getByText('Ordinary notice')).toBeInTheDocument()
})

it.each([
  'invalid sort "bogus"',
  'unknown view "bogus"; accepted values: full, summary',
  'unknown tag "removed"',
])('renders the ordinary notice for %s', (responseErrorText) => {
  render(<Notice error={new ApiError(API_HTTP_ERROR, 400, 'Bad request', { responseErrorText })} />)
  expect(screen.getByText('Ordinary notice')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

interface LabelValues {
  tags: string[]
  bonuses: string[]
  raids: string[]
  craftingSystems: string[]
}

const labelCases = [
  { key: 'tags', label: 'Tags', parameter: 'tag', savedValue: 'stale', optionLabel: 'stale' },
  {
    key: 'bonuses',
    label: 'Bonuses',
    parameter: 'bonus',
    savedValue: 'Strength:Nope',
    optionLabel: 'Strength (Nope)',
  },
  {
    key: 'raids',
    label: 'Raids',
    parameter: 'raid',
    savedValue: 'lost-raid',
    optionLabel: 'Lost Raid',
  },
  {
    key: 'craftingSystems',
    label: 'Crafting systems',
    parameter: 'crafting_system',
    savedValue: 'lost-crafting',
    optionLabel: 'Lost Crafting',
  },
] as const

const fetchVocabulary = vi.fn<() => Promise<{ slug: string; name: string }[]>>()
const labelDeclarations: DeclaredFilter<LabelValues>[] = labelCases.map(
  ({ key, label, parameter }) => ({
    key,
    label,
    parameter,
    kind: 'multi',
    optionSource: filterOptionSource<LabelValues, { slug: string; name: string }[]>({
      request: { path: `/v1/${parameter}`, parameters: {} },
      restoredLabelSource: key === 'raids' || key === 'craftingSystems' ? 'vocabulary' : 'value',
      queryOptions: (search) => ({
        queryKey: [parameter, search],
        queryFn: fetchVocabulary,
        staleTime: Infinity,
      }),
      toOptionSet: ({ shown, values }) => ({
        options: (shown ?? []).map(({ slug, name }) => ({ value: slug, label: name })),
        selectedOptionLabels:
          key === 'bonuses'
            ? new Map(
                values.bonuses.map((value) => {
                  const [name, qualifier] = value.split(':')
                  return [value, { name, qualifier }]
                }),
              )
            : undefined,
      }),
    }),
  }),
)

function LabelNotices({
  initialValues,
  error,
  hasAppliedRow = true,
}: {
  initialValues: LabelValues
  error: unknown
  hasAppliedRow?: boolean
}): React.JSX.Element {
  const [values, setValues] = useState(initialValues)
  return (
    <>
      {hasAppliedRow && (
        <DeclaredFilterChipRow
          declarations={labelDeclarations}
          values={values}
          onChange={setValues}
          onClearAll={() => setValues({ tags: [], bonuses: [], raids: [], craftingSystems: [] })}
        />
      )}
      <FilteredListErrorNotice
        error={error}
        declarations={labelDeclarations}
        values={values}
        onChange={setValues}
      >
        <p>Ordinary notice</p>
      </FilteredListErrorNotice>
      <p aria-label="Saved values">{JSON.stringify(values)}</p>
    </>
  )
}

it.each(
  labelCases.flatMap((labelCase) =>
    [false, true].flatMap((isCached) =>
      [false, true].map((isPadded) => ({ ...labelCase, isCached, isPadded })),
    ),
  ),
)(
  'matches the applied $key label (cached: $isCached, padded: $isPadded) and removes only that value',
  async ({ key, label, parameter, savedValue, optionLabel, isCached, isPadded }) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const savedSpelling = isPadded ? ` ${savedValue} ` : savedValue
    const initialValues: LabelValues = {
      tags: [],
      bonuses: [],
      raids: [],
      craftingSystems: [],
      [key]: [savedSpelling, 'kept'],
    }
    const declaration = labelDeclarations.find((filter) => filter.key === key)!
    if (!('optionSource' in declaration)) throw new Error('Expected an option source')
    fetchVocabulary.mockResolvedValue([{ slug: savedValue, name: optionLabel }])
    if (isCached) await client.fetchQuery(declaration.optionSource.queryOptions(''))
    fetchVocabulary.mockResolvedValue([])
    renderComponent(
      <StrictMode>
        <QueryClientProvider client={client}>
          <LabelNotices
            initialValues={initialValues}
            error={
              new ApiError(API_HTTP_ERROR, 400, 'Bad request', {
                responseErrorText: `unknown ${parameter} "${savedValue}"`,
              })
            }
          />
        </QueryClientProvider>
      </StrictMode>,
    )
    await userEvent.click(screen.getByRole('button', { name: namedByFacts('Show applied', '2') }))
    const expectedLabel =
      key === 'bonuses'
        ? isPadded
          ? ' Strength (Nope )'
          : optionLabel
        : isCached && !isPadded
          ? optionLabel
          : savedSpelling
    const appliedRow = within(screen.getByRole('region', { name: 'Applied filters' }))
    const appliedValue = appliedRow.getByRole('button', {
      name: `Remove ${label}: ${expectedLabel.trim()}`,
    })
    expect(appliedValue.textContent).toBe(
      key === 'bonuses' ? savedSpelling.replace(':', ': ') : expectedLabel,
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      `${label}: "${expectedLabel}" is no longer in the game data.`,
    )
    await userEvent.click(screen.getByRole('button', { name: `Remove from ${label}` }))
    expect(screen.getByLabelText('Saved values')).toHaveTextContent(
      JSON.stringify({ ...initialValues, [key]: ['kept'] }),
    )
    expect(screen.getByText('Ordinary notice')).toBeInTheDocument()
    expect(appliedRow.getAllByRole('button')).toHaveLength(1)
    client.clear()
  },
)

it.each(labelCases)(
  'observes later $key vocabulary updates without requesting options',
  async ({ key, parameter, label, savedValue, optionLabel }) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    fetchVocabulary.mockClear()
    fetchVocabulary.mockResolvedValue([{ slug: savedValue, name: optionLabel }])
    renderComponent(
      <StrictMode>
        <QueryClientProvider client={client}>
          <LabelNotices
            initialValues={{
              tags: [],
              bonuses: [],
              raids: [],
              craftingSystems: [],
              [key]: [savedValue],
            }}
            error={
              new ApiError(API_HTTP_ERROR, 400, 'Bad request', {
                responseErrorText: `unknown ${parameter} "${savedValue}"`,
              })
            }
            hasAppliedRow={false}
          />
        </QueryClientProvider>
      </StrictMode>,
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      `${label}: "${key === 'bonuses' ? optionLabel : savedValue}" is no longer in the game data.`,
    )
    expect(fetchVocabulary).not.toHaveBeenCalled()
    const declaration = labelDeclarations.find((filter) => filter.key === key)!
    if (!('optionSource' in declaration)) throw new Error('Expected an option source')
    await act(async () => {
      await client.fetchQuery(declaration.optionSource.queryOptions(''))
    })
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        `${label}: "${optionLabel}" is no longer in the game data.`,
      ),
    )
    expect(fetchVocabulary).toHaveBeenCalledOnce()
    client.clear()
  },
)
