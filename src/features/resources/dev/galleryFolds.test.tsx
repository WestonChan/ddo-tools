import { openEveryFold } from './openEveryFold'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

function renderOpenCards(sectionIds: string[]): HTMLElement {
  vi.spyOn(window, 'open').mockReturnValue(null)
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(120)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(48)
  const container = render(
    <HoverCardProvider>
      <GallerySections
        sections={COMPONENT_GALLERY_SECTIONS.filter(({ id }) => sectionIds.includes(id))}
      />
    </HoverCardProvider>,
  ).container
  openEveryFold(container)
  return container
}

function openCards(): NodeListOf<Element> {
  return document.querySelectorAll('.hover-card:not(.hover-card--preview)')
}

function matchingKeys(selectors: Record<string, string>, element: Element): string[] {
  return Object.keys(selectors).filter((key) => element.matches(selectors[key]))
}

function foldsWithLines(card: Element): Set<Element> {
  return new Set(
    Array.from(card.getElementsByClassName('fold__control'), (line) => line.closest('.fold')!),
  )
}

function foldWithLineAround(part: Element, folds: ReadonlySet<Element>): Element | null {
  let fold = part.closest('.fold')
  while (fold && !folds.has(fold)) fold = fold.parentElement!.closest('.fold')
  return fold
}

function foldStates(card: Element): (string | null)[] {
  return Array.from(card.getElementsByClassName('fold__control'), (control) =>
    control.getAttribute('aria-expanded'),
  )
}

const foldSections = ['folds', 'source-cards']

describe.each(foldSections)('folds in %s', (id) => {
  let container: HTMLElement
  beforeEach(() => {
    container = renderOpenCards([id])
  })
  it('leaves every fold open after a click on its plain content', () => {
    for (const card of container.querySelectorAll('.detail-card')) {
      const folds = foldsWithLines(card)
      const openStates = foldStates(card)
      for (const part of card.querySelectorAll('.fold, .fold *')) {
        if (part.closest(ACTS_ON_CLICK) || !foldWithLineAround(part, folds)) continue
        fireEvent.click(part)
        expect(foldStates(card), part.tagName + '.' + part.getAttribute('class')).toEqual(
          openStates,
        )
      }
    }
  })
})

describe('fold controls', () => {
  let container: HTMLElement
  beforeEach(() => {
    container = renderOpenCards(foldSections)
  })
  it('moves each of the seven folds from its line and leaves it open for other controls', () => {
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
      const folds = foldsWithLines(card)
      const openStates = foldStates(card)
      for (const [name, selector] of Object.entries(THINGS_THAT_ACT))
        for (const thing of fold.querySelectorAll(selector)) {
          if (foldWithLineAround(thing, folds) !== fold) continue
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
})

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
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      const part = node as Element
      if (part.matches(TOOLTIP_OPENERS)) return NodeFilter.FILTER_REJECT
      return part.matches('.detail-card *') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
    },
  })
  while (walker.nextNode()) {
    const part = walker.currentNode as Element
    part.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    if (vi.getTimerCount() === 0) continue
    act(() => vi.advanceTimersByTime(LONGEST_TOOLTIP_WAIT_MS))
    if (openCards().length > 0) openers.push(part)
    fireEvent.mouseLeave(part)
    act(() => vi.runAllTimers())
  }
  return openers
}

const ACTING_THINGS =
  'a, button, .ledger-row--actionable, .ledger-row--collapsible, .ledger-header-cell'

describe.each(COMPONENT_GALLERY_SECTIONS)('$label', ({ id }) => {
  let container: HTMLElement
  beforeEach(() => {
    container = renderOpenCards([id])
  })
  it('opens things in a card only from lines two deep at most, and known controls', () => {
    expect(
      [...container.querySelectorAll('.detail-card [aria-expanded]')]
        .filter((control) => !control.matches(`.fold__control, ${OTHER_CONTROLS}`))
        .map((control) => `${control.className}: ${control.textContent}`),
    ).toEqual([])
    expect(container.querySelector('.fold__rest .fold__rest .fold__rest')).toBeNull()
  })

  it('opens a tooltip in a card only from a name, a mark, a hinted control or a row that acts', () => {
    vi.useFakeTimers()
    expect(
      strayTooltipOpeners(container).map(
        (opener) => `${opener.tagName} ${opener.className}: ${opener.textContent}`,
      ),
    ).toEqual([])
  })

  it('shows a tooltip in a card only from what a click acts on', () => {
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
  })
})
