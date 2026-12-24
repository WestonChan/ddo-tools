import { StrictMode } from 'react'
import { afterEach, expect, it, vi, type MockInstance } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HoverCardProvider } from '../../../components'
import { ITEM_LIST_FILTERS } from '../queries/itemList'
import { GALLERY_SPECIMENS } from './gallerySpecimens'
import { GalleryFilterSpecimen } from './GalleryFilterSpecimen'
import { matchingFacts, namedByFacts } from '../../../test/matchingFacts'

const FILTER_SPECIMENS = GALLERY_SPECIMENS.filter((specimen) => specimen.section === 'filters')

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function renderStrictFilterSpecimen(
  specimen: (typeof FILTER_SPECIMENS)[number],
): ReturnType<typeof render> & { fetchSpy: MockInstance<typeof fetch> } {
  const fetchSpy = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response('{}', { status: 500 }))
  const rendered = render(
    <StrictMode>
      <HoverCardProvider>
        <GalleryFilterSpecimen specimen={specimen} />
      </HoverCardProvider>
    </StrictMode>,
  )
  return { ...rendered, fetchSpy }
}

it.each(FILTER_SPECIMENS)(
  'shows every chip in $title through StrictMode replay without fetching',
  (specimen) => {
    const { container, fetchSpy } = renderStrictFilterSpecimen(specimen)
    for (const entry of Object.values(ITEM_LIST_FILTERS))
      expect(screen.getByRole('button', { name: entry.label })).toBeInTheDocument()
    expect(container.querySelector('.detail-card')).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
  },
)

it('keeps socket options and bonus search through StrictMode replay without fetching', async () => {
  const specimen = FILTER_SPECIMENS.find((specimen) => specimen.title === 'Every chip')!
  const { fetchSpy } = renderStrictFilterSpecimen(specimen)
  await userEvent.click(screen.getByRole('button', { name: 'Socket' }))
  expect(screen.getByRole('option', { name: (name) => name.startsWith('red') })).toBeInTheDocument()
  expect(
    screen.getByRole('option', { name: (name) => name.startsWith('blue') }),
  ).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Bonuses' }))
  expect(screen.getAllByRole('option')).toHaveLength(2)
  await userEvent.type(screen.getByRole('combobox', { name: 'Bonuses' }), 'Strength')
  expect(screen.getAllByRole('option')).toHaveLength(1)
  expect(screen.getByRole('option', { name: /Strength/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Bonuses' }))
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(fetchSpy).not.toHaveBeenCalled()
})

it('keeps applied labels and attack options through StrictMode replay without fetching', async () => {
  const specimen = FILTER_SPECIMENS.find(
    (specimen) => specimen.title === 'Applied with match modes',
  )!
  const { fetchSpy } = renderStrictFilterSpecimen(specimen)
  await userEvent.click(screen.getByRole('button', { name: namedByFacts('Show applied', '6') }))
  expect(screen.getByText(matchingFacts('Socket', 'all'))).toBeInTheDocument()
  expect(screen.getByText(matchingFacts('Attack ability', 'any'))).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Remove Raid: A gallery raid' })).toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Remove Crafting system: Thunder-Forged' }),
  ).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Attack ability' }))
  expect(screen.getAllByRole('option')).toHaveLength(2)
  expect(fetchSpy).not.toHaveBeenCalled()
})
