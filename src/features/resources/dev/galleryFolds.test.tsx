import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent } from '@testing-library/react'
import { HoverCardProvider } from '../../../components'
import { render } from '../../../test/renderWithQueryClient'
import { COMPONENT_GALLERY_SECTIONS } from './componentGallerySections'
import { GallerySections } from './ComponentGalleryView'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const FOLDED_OBJECTS = {
  section: '.detail-card__section',
  description: '.resources-brief-description',
  stats: '.detail-stats',
  enchantments: '.resources-effect-ledger',
  source: '.resources-item-source-row',
  makes: '.resources-recipe-row__outputs > *',
  total: '.resources-craft-total',
}

const THINGS_THAT_ACT = {
  wikiIcon: '.wiki-link-icon',
  cardName: '.resources-hover-anchor[data-toggles-card]',
  itemName: 'button.resources-hover-anchor',
  noteBadge: '.resources-note-marker',
  calculatedHint: '.resources-effect-calculated',
  levelHint: '.resources-item-source-level[data-toggles-card]',
}

const ACTS_ON_CLICK = 'a, button, [data-toggles-card], .ledger-row--actionable'

const OTHER_CONTROLS = [
  '.detail-card__section-toggle',
  '.resources-recipe-button',
  '.ledger-row--actionable',
  '.ledger-row--collapsible',
  '[data-toggles-card]',
].join()

function renderCards(sectionIds = ['folds', 'source-cards']): HTMLElement {
  vi.spyOn(window, 'open').mockReturnValue(null)
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(120)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(48)
  return render(
    <HoverCardProvider>
      <GallerySections
        sections={COMPONENT_GALLERY_SECTIONS.filter(({ id }) => sectionIds.includes(id))}
      />
    </HoverCardProvider>,
  ).container
}

function openEveryFold(container: Element): void {
  for (;;) {
    const closed = container.querySelectorAll('.fold__control[aria-expanded="false"]')
    if (closed.length === 0) return
    for (const control of closed)
      if (control.isConnected && control.getAttribute('aria-expanded') === 'false')
        fireEvent.click(control)
  }
}

function openCards(): NodeListOf<Element> {
  return document.querySelectorAll('.hover-card:not(.hover-card--preview)')
}

function matchingKeys(selectors: Record<string, string>, element: Element): string[] {
  return Object.keys(selectors).filter((key) => element.matches(selectors[key]))
}

function foldWithLineAround(part: Element): Element | null {
  let fold = part.closest('.fold')
  while (
    fold &&
    ![...fold.querySelectorAll('.fold__control')].some((line) => line.closest('.fold') === fold)
  )
    fold = fold.parentElement!.closest('.fold')
  return fold
}

function foldStates(card: Element): (string | null)[] {
  return [...card.querySelectorAll('.fold__control')].map((control) =>
    control.getAttribute('aria-expanded'),
  )
}

it('moves each of the seven folds of a card from its line, and from nothing else on it', () => {
  const container = renderCards()
  openEveryFold(container)
  const actingThingsByObject = new Map<string, Set<string>>()
  for (const control of container.querySelectorAll('.detail-card .fold__control')) {
    if (!control.isConnected) continue
    const fold = control.closest('.fold')!
    const card = fold.closest('.detail-card')!
    const objects = matchingKeys(FOLDED_OBJECTS, fold)
    expect(objects, fold.className).toHaveLength(1)
    const [object] = objects
    const actingThings = actingThingsByObject.get(object) ?? new Set()
    actingThingsByObject.set(object, actingThings)
    const openStates = foldStates(card)
    for (const part of [fold, ...fold.querySelectorAll('*')]) {
      if (part.closest(ACTS_ON_CLICK) || foldWithLineAround(part) !== fold) continue
      fireEvent.click(part)
      expect(foldStates(card), `${object}: ${part.outerHTML.slice(0, 120)}`).toEqual(openStates)
    }
    for (const [name, selector] of Object.entries(THINGS_THAT_ACT))
      for (const thing of fold.querySelectorAll(selector)) {
        if (foldWithLineAround(thing) !== fold) continue
        expect(thing.matches(ACTS_ON_CLICK), `${object}: ${name}`).toBe(true)
        if (actingThings.has(name)) continue
        actingThings.add(name)
        fireEvent.click(thing)
        expect(foldStates(card), `${object}: ${name}`).toEqual(openStates)
        if (!thing.matches('[data-toggles-card]')) continue
        expect(openCards(), `${object}: ${name}`).toHaveLength(1)
        fireEvent.click(thing)
        expect(openCards(), `${object}: ${name}`).toHaveLength(0)
      }
    expect(control, object).toHaveTextContent('Show less')
    fireEvent.click(control)
    expect(control, object).toHaveAttribute('aria-expanded', 'false')
    expect(control, object).not.toHaveTextContent('Show less')
    fireEvent.click(control)
    openEveryFold(card)
  }
  expect(
    Object.fromEntries(
      [...actingThingsByObject].map(([object, names]) => [object, [...names].sort()]),
    ),
  ).toEqual({
    section: ['cardName', 'itemName', 'levelHint', 'wikiIcon'],
    description: [],
    stats: [],
    enchantments: ['calculatedHint', 'cardName', 'noteBadge'],
    source: ['cardName', 'wikiIcon'],
    makes: ['cardName'],
    total: ['cardName'],
  })
})

it.each(COMPONENT_GALLERY_SECTIONS)(
  'opens things in a card of $label only from lines two deep at most, and known controls',
  ({ id }) => {
    const container = renderCards([id])
    openEveryFold(container)
    expect(
      [...container.querySelectorAll('.detail-card [aria-expanded]')]
        .filter((control) => !control.matches(`.fold__control, ${OTHER_CONTROLS}`))
        .map((control) => `${control.className}: ${control.textContent}`),
    ).toEqual([])
    expect(container.querySelector('.fold__rest .fold__rest .fold__rest')).toBeNull()
  },
)

const TOOLTIP_OPENERS = [
  '.resources-hover-anchor',
  THINGS_THAT_ACT.noteBadge,
  THINGS_THAT_ACT.calculatedHint,
  THINGS_THAT_ACT.levelHint,
  '.ledger-row--actionable',
  '.ledger-row--collapsible',
  '[data-tip]',
].join()

const LONGEST_TOOLTIP_WAIT_MS = 1000

function strayTooltipOpeners(container: Element): Element[] {
  const openers: Element[] = []
  for (const part of container.querySelectorAll('.detail-card *')) {
    if (part.closest(TOOLTIP_OPENERS) || openers.some((opener) => opener.contains(part))) continue
    part.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    if (vi.getTimerCount() === 0) continue
    act(() => vi.advanceTimersByTime(LONGEST_TOOLTIP_WAIT_MS))
    if (openCards().length > 0) openers.push(part)
    fireEvent.mouseLeave(part)
    act(() => vi.runAllTimers())
  }
  return openers
}

it.each(COMPONENT_GALLERY_SECTIONS)(
  'opens a tooltip in a card of $label only from a name, a mark, a hinted control or a row that acts',
  ({ id }) => {
    const container = renderCards([id])
    openEveryFold(container)
    vi.useFakeTimers()
    expect(
      strayTooltipOpeners(container).map(
        (opener) => `${opener.tagName} ${opener.className}: ${opener.textContent}`,
      ),
    ).toEqual([])
  },
)

const ACTING_THINGS =
  'a, button, .ledger-row--actionable, .ledger-row--collapsible, .ledger-header-cell'

it.each(COMPONENT_GALLERY_SECTIONS)(
  'shows a tooltip in a card of $label only from what a click acts on',
  ({ id }) => {
    const container = renderCards([id])
    openEveryFold(container)
    const cardParts = (selector: string): Element[] => [
      ...container.querySelectorAll(`.detail-card :is(${selector})`),
    ]
    const describe = (element: Element): string => `${element.className}: ${element.textContent}`
    expect(
      cardParts('[data-tip]')
        .filter((hint) => !hint.closest(ACTING_THINGS) && !hint.querySelector(ACTING_THINGS))
        .map(describe),
    ).toEqual([])
    expect(
      cardParts('.ledger-row[data-hover-card-kind]')
        .filter(
          (row) =>
            row.querySelectorAll('.resources-hover-anchor[data-toggles-card]').length !==
            (row.matches(ACTING_THINGS) ? 0 : 1),
        )
        .map(describe),
    ).toEqual([])
    expect(
      cardParts('.resources-hover-anchor:not([data-toggles-card], button)').map(describe),
    ).toEqual([])
  },
)
