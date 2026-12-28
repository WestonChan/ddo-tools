import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { REFERENCE_CARDS } from '../components/detail/referenceCards'
import { GallerySections } from './ComponentGalleryView'
import { COMPONENT_GALLERY_SECTIONS } from './componentGallerySections'
import { GALLERY_SPECIMENS } from './gallerySpecimens'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it.each(Object.keys(REFERENCE_CARDS))('opens the %s specimen without a request', async (kind) => {
  vi.useFakeTimers()
  const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unseeded card'))
  const specimen = GALLERY_SPECIMENS.find(
    (entry) => entry.section === 'references' && entry.card.kind === kind,
  )
  expect(specimen?.section).toBe('references')
  render(
    <GallerySections
      sections={COMPONENT_GALLERY_SECTIONS.filter((section) => section.id === 'references')}
    />,
  )
  const article = screen.getByRole('heading', { name: specimen!.title }).closest('article')!
  const name = within(article).getByRole('button')
  fireEvent.mouseOver(name)
  await act(() => vi.advanceTimersByTimeAsync(120))
  const card = screen.getByRole(kind === 'hint' ? 'tooltip' : 'dialog')
  expect(card).toHaveAttribute('data-kind', kind)
  expect(card).toHaveTextContent(name.textContent!)
  expect(card.querySelector('.status-notice')).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})
