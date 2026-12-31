import type { CardPiece } from '../src/components/cardPiece'

type TextStyle = {
  size: string | { pane: string; hover: string }
  color: string
  weight?: string
  isMonospaced?: boolean
  isUppercase?: boolean
  spacing?: string
  background?: string
  border?: string
  bottom?: string
}

export type CardLook = TextStyle & {
  only?: 'pane' | 'hover'
  link?: string
  digits?: number
  states?: Record<string, Partial<TextStyle>>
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
    states: { '[data-note-kind="game_bug"]': { color: 'var(--status-warn)' } },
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
  'section-heading': { ...eyebrow, bottom: hairline },
  'fold-action': {
    only: 'hover',
    size: 'label',
    color: link,
    bottom: '1px solid transparent',
    states: { '.fold__line--stays .fold__control': { bottom: hairline } },
  },
  description: { size: copy, color: muted },
  'other-name': { size: 'hover-copy', color: 'var(--text-body)' },
  origin: { size: 'hover-copy', color: muted },
  'column-heading': { ...eyebrow, only: 'pane' },
  'enchantment-name': name,
  'bonus-type': label,
  'enchantment-value': { size: 'body', isMonospaced: true, color: 'var(--text-numeric)' },
  empty: { size: 'body-sm', color: 'var(--text-faint)' },
  damage: label,
  calculation: label,
  'tier-heading': { ...eyebrow, color: muted, link: 'inherit' },
  'socket-name': { ...name, color: muted },
  'control-count': label,
  'set-heading': { size: 'set-name', weight: 'semibold', color: link },
  'set-label': { ...eyebrow, size: 'set-eyebrow', spacing: 'detail-stat' },
  'set-toggle': { size: 'detail-tag-label', color: link },
  'list-name': { size: copy, color: 'var(--text-body)', link },
  'list-facts': { size: copy, color: muted },
  level: {
    size: copy,
    color: muted,
    digits: 0.92,
    states: { '[data-section-key="sources"] .resources-card-level': { size: 'label' } },
  },
  'row-count': { size: copy, color: muted },
  'count-label': { size: count, color: muted },
  count: { size: count, isMonospaced: true, color: 'var(--text-numeric)' },
  quantity: { size: 'label', isMonospaced: true, color: 'var(--text-numeric)' },
  'price-separator': { size: 'hover-copy', color: 'var(--text-faint)' },
  'ingredient-name': { size: 'hover-copy', color: 'var(--text-body)', link },
}
