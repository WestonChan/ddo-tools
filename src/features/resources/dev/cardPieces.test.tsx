import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { HoverCardProvider } from '../../../components'
import { GalleryQueryClient } from './GalleryQueryClient'
import { GALLERY_CARDS } from './galleryReferences'
import { openEveryFold } from './openEveryFold'
import { ReferencePaneCard, ReferenceHoverCard } from '../components/detail/ResourceCard'
import type { ResourceKind } from '../components/detail/referenceCards'
import type { SectionKey } from '../components/detail/cardSections'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

const ownLayouts = {
  stats: 'Item statistics have a grid and extra fields.',
  clickies: 'Clickies combine spell text with controls.',
  sources: 'Sources have a breadcrumb and optional price.',
  recipes: 'Recipes contain alternatives and ingredients.',
  'rule-conditions': 'Each alternative describes a rule.',
  'cost-to-craft': 'The craft total folds over selected recipes.',
  status: 'Loading and error notices contain their own controls.',
} satisfies Partial<Record<SectionKey, string>>

const list = ['list-name', 'list-facts', 'level']
const enchantments = ['enchantment-name', 'bonus-type', 'enchantment-value']
const expected: Record<ResourceKind, string[]> = {
  item: [...enchantments, 'description', 'note', 'empty', 'damage'],
  augment: [...enchantments, 'description', 'note'],
  enchantment: ['count', 'damage'],
  set: [...enchantments, ...list, 'tier-heading'],
  quest: list,
  adventurePack: list,
  questChain: list,
  saga: list,
  craftingSystem: ['ingredient-name'],
  vendor: [...list, 'ingredient-name', 'row-count'],
  event: list,
  itemRule: ['section-heading'],
  itemList: ['list-name'],
  socket: ['count'],
}

function checkCard(card: Element): Set<string> {
  const pieces = new Set<string>()
  const problems = new Set<string>()
  const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const parent = node.parentElement!
    const word = node.textContent?.trim()
    if (!word) continue
    const section = parent.closest('[data-section-key]')?.getAttribute('data-section-key') ?? ''
    if (!parent.closest('[data-card-piece]') && !Object.hasOwn(ownLayouts, section))
      expect.soft(parent, section + ' unmarked ' + word).not.toBeVisible()
  }
  for (const el of card.querySelectorAll('*')) {
    const piece = el.getAttribute('data-card-piece')
    if (piece) pieces.add(piece)
    const text = el.textContent?.trim() ?? ''
    const required = /^(?:ML|Level) \d+(?: \/ \d+)?$/.test(text)
      ? 'level'
      : /^\d[\d,]* pieces?$/.test(text)
        ? 'tier-heading'
        : /^\d[\d,]* items?$/.test(text)
          ? 'row-count'
          : /^\d[\d,]* (?:ingredients?|picks?|bonus(?:es)?|choices?)$/.test(text)
            ? 'control-count'
            : null
    if (
      required &&
      !el.closest('[data-card-piece="' + required + '"]') &&
      !el.querySelector('[data-card-piece="' + required + '"]')
    )
      problems.add(text + ' needs ' + required)
  }
  for (const fact of card.querySelectorAll('.detail-card__fact')) {
    expect(fact.querySelector('[data-card-piece="fact-label"]')).toBeVisible()
    expect(fact.querySelector('[data-card-piece="fact-value"]')).toBeVisible()
  }
  for (const row of card.querySelectorAll('[data-section-key="found-on"] .detail-value-row')) {
    if (!row.querySelector('[data-card-piece="count"]'))
      problems.add(row.textContent + ' needs count')
  }
  expect.soft([...problems]).toEqual([])
  return pieces
}
const client = new GalleryQueryClient()
it.each(Object.keys(expected) as ResourceKind[])(
  'uses shared pieces for every %s card in both views',
  (kind) => {
    const seen = { pane: new Set<string>(), hover: new Set<string>() }
    for (const { card } of GALLERY_CARDS.filter((entry) => entry.card.kind === kind)) {
      const { container, unmount } = render(
        <QueryClientProvider client={client}>
          <HoverCardProvider>
            <ReferencePaneCard reference={card} />
            <ReferenceHoverCard reference={card} />
          </HoverCardProvider>
        </QueryClientProvider>,
      )
      openEveryFold(container)
      for (const band of container.querySelectorAll(
        '.ledger-row--collapsible[aria-expanded="false"]',
      ))
        fireEvent.click(band)
      for (const variant of ['pane', 'hover'] as const) {
        const root = container.querySelector('.detail-card--' + variant)!
        for (const piece of checkCard(root)) seen[variant].add(piece)
      }
      unmount()
    }
    for (const variant of ['pane', 'hover'] as const) {
      expect([...seen[variant]], variant).toEqual(
        expect.arrayContaining(['kind', 'name', ...expected[kind]]),
      )
    }
  },
)
