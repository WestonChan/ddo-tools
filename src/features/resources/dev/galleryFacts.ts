export type GalleryFact =
  string | { kind: 'link' | 'number' | 'box' | 'counted box'; label: string }

export type GalleryFactsPlacement =
  'left' | 'center' | 'right' | 'centered flex row' | 'right-aligned inline flex' | 'flex column'

export interface GalleryFactsRow {
  section: 'facts'
  kind: 'separated-facts'
  title: string
  branch: string
  facts: readonly GalleryFact[]
  placement?: GalleryFactsPlacement
  frameWidthsPx?: readonly number[]
  isOneLine?: boolean
}

const CHARACTER_FACTS = [
  'Khyber',
  '18 Paladin / 2 Rogue',
  'Half Elf',
  'Chaosmancer',
  '7 past lives',
] as const

const WRAPPING_FRAME_WIDTHS_PX = [300, 210, 130] as const

const WRAPPED_PLACEMENTS: readonly GalleryFactsPlacement[] = [
  'left',
  'center',
  'right',
  'centered flex row',
  'right-aligned inline flex',
  'flex column',
]

export const GALLERY_FACTS_ROWS: readonly GalleryFactsRow[] = [
  {
    section: 'facts',
    kind: 'separated-facts',
    title: 'Two facts',
    branch: 'One line between two facts',
    facts: ['Half Elf', '18 Paladin / 2 Rogue'],
  },
  {
    section: 'facts',
    kind: 'separated-facts',
    title: 'Five facts',
    branch: 'One line between each pair, none before the first or after the last',
    facts: CHARACTER_FACTS,
  },
  {
    section: 'facts',
    kind: 'separated-facts',
    title: 'A number and a link',
    branch: 'Facts that are elements: a number, and a link with an icon that ends the row',
    facts: [
      { kind: 'number', label: 'v0.0.142' },
      'updated today',
      { kind: 'link', label: 'GitHub' },
    ],
  },
  ...WRAPPED_PLACEMENTS.map((placement) => ({
    section: 'facts' as const,
    kind: 'separated-facts' as const,
    title: `Wrapped, ${placement}`,
    branch: 'Three widths; no line is left at the start or the end of a row',
    facts: CHARACTER_FACTS,
    placement,
    frameWidthsPx: WRAPPING_FRAME_WIDTHS_PX,
  })),
  {
    section: 'facts',
    kind: 'separated-facts',
    title: 'Wrapped links',
    branch: 'Every fact is a link with an icon, so a row may break on either side of a box',
    facts: CHARACTER_FACTS.map((label) => ({ kind: 'link' as const, label })),
    frameWidthsPx: WRAPPING_FRAME_WIDTHS_PX,
  },
  {
    section: 'facts',
    kind: 'separated-facts',
    title: 'Wrapped links among text',
    branch: 'Links with an icon and plain text take turns, so a row may break beside either',
    facts: CHARACTER_FACTS.map((label, index) =>
      index % 2 === 0 ? { kind: 'link' as const, label } : label,
    ),
    frameWidthsPx: WRAPPING_FRAME_WIDTHS_PX,
  },
  {
    section: 'facts',
    kind: 'separated-facts',
    title: 'Short facts after wide boxes',
    branch:
      'Names with an icon, too wide for the narrow frames, alone and after a count, each before a fact short enough to share the next row',
    facts: [
      { kind: 'box', label: 'Chaosmancer' },
      { kind: 'box', label: 'Io' },
      { kind: 'box', label: 'Stormreaver' },
      '2',
      { kind: 'counted box', label: '4×Quartermaster' },
      '3',
    ],
    frameWidthsPx: [420, 90, 60],
  },
  {
    section: 'facts',
    kind: 'separated-facts',
    title: 'Cut short',
    branch: 'One row that ends in an ellipsis, with no line through it or after it',
    facts: CHARACTER_FACTS,
    frameWidthsPx: WRAPPING_FRAME_WIDTHS_PX,
    isOneLine: true,
  },
]
