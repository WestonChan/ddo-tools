import { foldedCountLabel } from '../../../components'

export interface GalleryFold {
  heading: string
  firstRows: readonly string[]
  restRows: readonly string[]
  closedLabel: string | null
  besideControl?: string
  foldInside?: GalleryFold
}

export interface GalleryFoldSpecimenDefinition {
  section: 'folds'
  kind: 'fold'
  title: string
  branch: string
  fold: GalleryFold
  isScrolled?: true
}

function countedFold(heading: string, rowName: string, rowCount: number): GalleryFold {
  const rows = Array.from({ length: rowCount }, (_, index) => `${rowName} ${index + 1}`)
  return {
    heading,
    firstRows: rows.slice(0, 5),
    restRows: rows.slice(5),
    closedLabel: foldedCountLabel(rows.length - 5),
  }
}

const INGREDIENTS_FOLD: GalleryFold = {
  heading: 'Eldritch Altar',
  firstRows: ['Crafted at'],
  restRows: ['Shard of Power', 'Purified Eberron Dragonshard', 'Planar Focus'],
  closedLabel: 'Show',
  besideControl: '3 ingredients',
}

export const GALLERY_FOLD_SPECIMENS: readonly GalleryFoldSpecimenDefinition[] = [
  {
    section: 'folds',
    kind: 'fold',
    title: 'A count',
    branch: 'The line under the first five rows opens and closes the list, and nothing else does',
    fold: countedFold('Drops here', 'Item', 13),
  },
  {
    section: 'folds',
    kind: 'fold',
    title: 'Words',
    branch: 'The closed line says what is hidden in words, not in a count',
    fold: {
      heading: 'Total',
      firstRows: ['Essence', 'Greater Essence'],
      restRows: ['Shard of Power', 'Planar Focus'],
      closedLabel: '2 more ingredients and recipes',
    },
  },
  {
    section: 'folds',
    kind: 'fold',
    title: 'Text beside the control',
    branch: 'The text stays, and only the action on the right changes its words',
    fold: INGREDIENTS_FOLD,
  },
  {
    section: 'folds',
    kind: 'fold',
    title: 'Nothing folded',
    branch: 'Every row shows, and there is no line',
    fold: {
      heading: 'Quests',
      firstRows: ['The Pit', 'Tear of Dhakaan'],
      restRows: [],
      closedLabel: null,
    },
  },
  {
    section: 'folds',
    kind: 'fold',
    title: 'A fold in a fold',
    branch: 'Each line moves its own fold; open, the inner list keeps its place in the outer one',
    fold: {
      heading: 'Obtained from',
      firstRows: ['The Shroud'],
      restRows: ['The Vision of Destruction', 'Tower of Despair'],
      closedLabel: '+2 more',
      foldInside: INGREDIENTS_FOLD,
    },
  },
  {
    section: 'folds',
    kind: 'fold',
    title: 'The largest set',
    branch: '97 pieces, five shown; open, the line stays at the top of the card while they scroll',
    fold: countedFold('Pieces', 'Piece', 97),
    isScrolled: true,
  },
  {
    section: 'folds',
    kind: 'fold',
    title: 'The longest list',
    branch:
      '390 recipes, five shown; open, the line stays at the top of the card while they scroll',
    fold: countedFold('Recipes', 'Recipe', 390),
    isScrolled: true,
  },
]
