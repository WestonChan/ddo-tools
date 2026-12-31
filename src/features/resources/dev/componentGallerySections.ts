import {
  ChevronsUpDown,
  Columns2,
  PanelsTopLeft,
  Gem,
  Hammer,
  Link,
  ListFilter,
  Layers,
  MapPin,
  MousePointerClick,
  ShieldHalf,
  Sparkles,
  Sword,
  Tag,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'

export type ComponentGallerySectionId =
  | 'filters'
  | 'facts'
  | 'folds'
  | 'header'
  | 'weapons'
  | 'armor'
  | 'enchantments'
  | 'sets'
  | 'augments'
  | 'sources'
  | 'source-cards'
  | 'clickies'
  | 'status'
  | 'cards'
  | 'references'

export interface ComponentGallerySection {
  id: ComponentGallerySectionId
  label: string
  Icon: LucideIcon
}

export const COMPONENT_GALLERY_SECTIONS: readonly ComponentGallerySection[] = [
  { id: 'filters', label: 'Item filters', Icon: ListFilter },
  { id: 'facts', label: 'Separated facts', Icon: Columns2 },
  { id: 'folds', label: 'Folds', Icon: ChevronsUpDown },
  { id: 'header', label: 'Header and chips', Icon: Tag },
  { id: 'weapons', label: 'Weapons', Icon: Sword },
  { id: 'armor', label: 'Armor and shields', Icon: ShieldHalf },
  { id: 'enchantments', label: 'Enchantments', Icon: Sparkles },
  { id: 'sets', label: 'Sets', Icon: Layers },
  { id: 'augments', label: 'Item slots', Icon: Gem },
  { id: 'sources', label: 'Obtained from', Icon: MapPin },
  { id: 'source-cards', label: 'Source cards', Icon: Hammer },
  { id: 'clickies', label: 'Clickies', Icon: MousePointerClick },
  { id: 'status', label: 'Loading and errors', Icon: TriangleAlert },
  { id: 'cards', label: 'Every kind of card', Icon: PanelsTopLeft },
  { id: 'references', label: 'Name cards', Icon: Link },
]
