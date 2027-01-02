import type { CardPiece } from '../src/components/cardPiece'

export type CardBox = {
  background?: string
  image?: string
  shadow?: string
  border?: string
  bottom?: string
}

type TextStyle = CardBox & {
  size: string | { pane: string; hover: string }
  color: string
  weight?: string
  isMonospaced?: boolean
  isUppercase?: boolean
  spacing?: string
}

export type CardLook = TextStyle & {
  only?: 'pane' | 'hover'
  isLinkRequired?: boolean
  link?: string
  digits?: number
  states?: Record<string, Partial<TextStyle> & { only?: 'pane' | 'hover' }>
}

const eyebrow = {
  size: 'micro',
  weight: 'semibold',
  color: 'var(--text-faint)',
  isUppercase: true,
  spacing: 'eyebrow',
}
const muted = 'var(--text-muted)'
const heading = 'var(--text-heading)'
const link = 'var(--text-link)'
const label = { size: 'label', color: muted }
const name = { size: 'body', weight: 'medium', color: heading, link }
const copy = { pane: 'body-sm', hover: 'hover-copy' }
const count = { pane: 'label', hover: 'hover-copy' }
const hairline = '1px solid var(--border-hairline)'
const rule = '1px solid var(--border-default)'
const panel = 'var(--bg-panel)'
export const CARD_CONTAINERS: Record<string, CardBox & { only?: 'pane' | 'hover' }> = {
  'mark.search-match': {
    background: 'color-mix(in srgb, var(--accent-fill) 30%, var(--surface-card))',
  },
  '.detail-card--pane .detail-card__header': {
    only: 'pane',
    background: 'var(--surface-raised)',
    bottom: rule,
    shadow: 'var(--inset-top)',
  },
  '.ledger-table': {
    image: 'linear-gradient(var(--border-strong), var(--border-strong))',
    bottom: '1px solid transparent',
  },
  '.ledger-header-row': { only: 'pane', bottom: '3px double var(--border-strong)' },
  '.ledger-row:has(+ .ledger-row--nested)': { bottom: '1px solid transparent' },
  '.ledger-row--subheading': { background: panel, bottom: hairline },
  '.ledger-row--heading, .ledger-row--heading ~ .ledger-row': { background: panel, bottom: rule },
  '.ledger-row': { bottom: rule },
  '.resources-effect-bonus-group': { bottom: '1px dotted var(--border-hairline)' },
  '.resources-enchantment-row, .detail-value-row, .resources-recipe-row, .resources-item-source-row':
    { bottom: hairline },
  '.detail-card--hover .hover-card-row': { only: 'hover', bottom: hairline },
}

function slotFill(color: string, percent = 82): string {
  return `color-mix(in oklch, ${color} ${percent}%, #000)`
}

export const CARD_LOOKS: Record<CardPiece, CardLook> = {
  kind: eyebrow,
  name: { size: { pane: 'stat', hover: 'hover-title' }, weight: 'bold', color: heading },
  chip: {
    ...eyebrow,
    weight: 'bold',
    color: 'var(--text-body)',
    border: '1px solid transparent',
    states: {
      ':not([data-kind])': {},
      '[data-kind="legacy"]': {
        color: muted,
        background: 'var(--surface-sunken)',
        border: '1px solid var(--text-muted)',
      },
      '[data-kind="craftable"]': {
        color: 'var(--amber-400)',
        background: 'var(--surface-sunken)',
        border: '1px solid var(--amber-500)',
      },
    },
  },
  note: {
    ...label,
    weight: 'semibold',
    states: {
      '[data-note-kind="unverified"]': {},
      '[data-note-kind="game_bug"]': { color: 'var(--status-warn)' },
    },
  },
  'pane-actions': { ...label, only: 'pane', border: hairline, background: 'rgba(19, 1, 1, 0.3)' },
  'fact-label': eyebrow,
  'fact-value': {
    size: { pane: 'hover-title', hover: 'hover-copy' },
    color: heading,
    weight: 'semibold',
    digits: 1,
    link: 'inherit',
  },
  'slot-mark': {
    size: 'body-sm',
    weight: 'bold',
    color: '#fff',
    states: {
      '.augment-slot-word': { size: 'hover-title', weight: 'semibold', color: muted },
      '.augment-slot-symbol--blue': { background: slotFill('var(--arcane-400)') },
      '.augment-slot-symbol--red': { background: slotFill('var(--rust-400)') },
      '.augment-slot-symbol--yellow': { background: slotFill('var(--amber-400)', 72) },
      '.augment-slot-symbol--green': { background: slotFill('var(--moss-400)') },
      '.augment-slot-symbol--purple': { background: slotFill('var(--violet-400)') },
      '.augment-slot-symbol--orange': {
        background: slotFill('color-mix(in oklch, var(--rust-400) 50%, var(--amber-400))'),
      },
      '.augment-slot-symbol--colorless': { background: 'var(--stone-300)', color: '#14110e' },
      '.augment-slot-symbol--sun': { background: slotFill('var(--augment-sun)', 72) },
      '.augment-slot-symbol--moon': { background: slotFill('var(--augment-moon)') },
      '.augment-slot-symbol--dino': { background: 'var(--stone-500)' },
    },
  },
  'section-heading': { ...eyebrow, bottom: hairline, link: 'inherit' },
  'fold-action': {
    only: 'hover',
    size: 'label',
    color: link,
    bottom: '1px solid transparent',
    states: {
      '.fold__line--stays .fold__control': { bottom: hairline },
      ':not(.fold__line--stays *)': {},
    },
  },
  description: { size: copy, color: muted },
  'other-name': { size: 'hover-copy', color: 'var(--text-body)' },
  origin: { size: 'hover-copy', color: muted },
  'column-heading': { ...eyebrow, only: 'pane' },
  'enchantment-name': {
    ...name,
    states: {
      '.ledger-row--nested *': { size: 'label', weight: 'regular' },
      ':not(.ledger-row--nested *)': {},
    },
  },
  'bonus-type': label,
  'enchantment-value': {
    size: 'body',
    isMonospaced: true,
    color: 'var(--text-numeric)',
    states: {
      '.ledger-row--nested *': { size: 'label' },
      ':not(.ledger-row--nested *)': {},
    },
  },
  empty: { size: 'body-sm', color: 'var(--text-faint)' },
  damage: label,
  calculation: label,
  'tier-heading': { ...eyebrow, color: muted, link: 'inherit' },
  'socket-name': {
    size: 'body',
    weight: 'semibold',
    color: heading,
    states: {
      '.resources-socket-name--empty': { weight: 'medium', color: muted },
      ':not(.resources-socket-name--empty):not(:has([data-card-name]))': { only: 'pane' },
      ':has([data-card-name])': { only: 'hover', color: link },
    },
  },
  'control-count': {
    ...label,
    states: {
      '.resources-socket-description': {},
      '.detail-card__section-summary': { color: 'var(--text-faint)' },
    },
  },
  'set-heading': { size: 'set-name', weight: 'semibold', color: link },
  'set-label': { ...eyebrow, size: 'set-eyebrow', spacing: 'detail-stat' },
  'set-toggle': { size: 'detail-tag-label', color: link },
  'list-name': { size: copy, color: link, isLinkRequired: true },
  'list-facts': { size: copy, color: muted },
  level: {
    size: copy,
    color: muted,
    digits: 0.92,
    states: {
      '[data-section-key="sources"] *': { size: 'label' },
      ':not([data-section-key="sources"] *)': {},
    },
  },
  'row-count': { size: copy, color: muted },
  'count-label': { size: count, color: muted },
  count: { size: count, isMonospaced: true, color: 'var(--text-numeric)' },
  quantity: { size: 'label', isMonospaced: true, color: 'var(--text-numeric)' },
  'price-separator': { size: 'hover-copy', color: 'var(--text-faint)' },
  'ingredient-name': { size: 'hover-copy', color: 'var(--text-body)', link },
}
