import { slotName } from '../components/detail/slotName'
import { GALLERY_FILTER_EFFECTS, GALLERY_SOCKET_TYPES } from './galleryFilters'
import type { CardKind, CardReference } from '../components/detail/cardReferences'
import {
  GALLERY_ITEMS,
  GALLERY_SELLER_QUEST,
  GALLERY_PLACE_VENDORS,
  GALLERY_SETS,
  GALLERY_AUGMENT_DETAILS,
  GREEN_STEEL_AUGMENT,
  galleryItemBySlug,
  gallerySourceDetail,
  gallerySlug,
} from './galleryItems'

const item = GALLERY_ITEMS.find((item) => item.effects.length)!
const effect = item.effects[0]
const [quest] = GALLERY_ITEMS.flatMap((item) => item.quests)
const [chain] = GALLERY_ITEMS.flatMap((item) => item.questChains)
const [saga] = GALLERY_ITEMS.flatMap((item) => item.sagas)
const sources = GALLERY_ITEMS.flatMap((item) => [
  ...item.adventurePackDrops,
  ...item.sourcesBeyondQuests,
])
const pack = sources.find((source) => source.kind === 'adventurePack' && source.slug)!
const event = sources.find((source) => source.kind === 'event')!
const merchant = sources.find(
  (source) => source.kind === 'vendor' && source.slug === gallerySlug('gallery-merchant'),
)!
const forge = sources.find(
  (source) => source.kind === 'craftingSystem' && source.slug === gallerySlug('gallery-forge'),
)!
const forgeDetail = gallerySourceDetail('craftingSystem', forge.slug!, forge.name)
const workshop = {
  kind: 'craftingSystem',
  slug: gallerySlug('gallery-workshop'),
  name: 'Gallery Workshop',
} as const
const [recipe] = forgeDetail.recipes
export const GALLERY_WORKSHOP = {
  ...forgeDetail,
  ...workshop,
  recipes: [recipe],
  items: forgeDetail.items.filter((item) =>
    recipe.outputs.some((output) => output.kind === 'item' && output.slug === item.slug),
  ),
}
const vendor = gallerySourceDetail('vendor', merchant.slug!, merchant.name)
const owner = { kind: 'vendor' as const, slug: vendor.slug }
const [list] = vendor.itemLists
const [rule] = vendor.itemRules
const socket = GALLERY_SOCKET_TYPES.find((slot) => slot.crafting_system)!
const [augment] = GALLERY_AUGMENT_DETAILS
const [set] = GALLERY_SETS
const hint = sources.find((source) => source.kind === 'starter')!

const references = {
  item: { title: 'Item', name: item.name, card: { kind: 'item', slug: item.slug } },
  itemList: {
    title: 'Item list',
    name: list.name,
    card: { kind: 'itemList', slug: list.slug, name: list.name, owner },
  },
  itemRule: {
    title: 'Item rule',
    name: rule.name,
    card: { kind: 'itemRule', slug: rule.slug, name: rule.name, owner },
  },
  augment: { title: 'Augment', name: augment.name, card: { kind: 'augment', slug: augment.slug } },
  enchantment: {
    title: 'Enchantment',
    name: effect.name,
    card: { kind: 'enchantment', effect, originName: item.name },
  },
  set: { title: 'Set', name: set.name, card: { kind: 'set', slug: set.slug } },
  quest: { title: 'Quest', name: quest.name, card: { kind: 'quest', slug: quest.slug } },
  adventurePack: {
    title: 'Adventure pack',
    name: pack.name,
    card: { kind: 'adventurePack', slug: pack.slug!, name: pack.name },
  },
  questChain: {
    title: 'Quest chain',
    name: chain.name,
    card: { kind: 'questChain', slug: chain.slug, name: chain.name },
  },
  saga: {
    title: 'Saga',
    name: saga.name,
    card: { kind: 'saga', slug: saga.slug, name: saga.name },
  },
  craftingSystem: {
    title: 'Crafting system',
    name: workshop.name,
    card: workshop,
  },
  vendor: {
    title: 'Vendor',
    name: vendor.name,
    card: { kind: 'vendor', slug: vendor.slug, name: vendor.name },
  },
  event: {
    title: 'Event',
    name: event.name,
    card: { kind: 'event', slug: event.slug!, name: event.name },
  },
  socket: {
    title: 'Socket',
    name: slotName(socket),
    card: { kind: 'socket', slug: socket.slug },
  },
  hint: { title: 'Source hint', name: hint.name, card: { kind: 'hint', name: hint.name } },
} satisfies { [Kind in CardKind]: { title: string; name: string; card: CardReference<Kind> } }

export interface GalleryReference {
  section: 'references'
  title: string
  branch: string
  name: string
  card: CardReference
}

export const GALLERY_REFERENCES: GalleryReference[] = Object.values(references).map(
  (reference) => ({ ...reference, section: 'references', branch: 'Opens the card for this name.' }),
)

const alias = GALLERY_FILTER_EFFECTS.find((effect) => effect.matchedAlias)!
const ring = galleryItemBySlug(gallerySlug('enchanted-ring'))
const grouped = ring.effects.find((effect) => effect.bonuses.some((bonus) => bonus.group))!
const enchantmentExamples = [
  { title: 'Stats by slug', card: { kind: 'enchantment', slug: grouped.slug } },
  {
    title: 'Matched alias',
    card: { kind: 'enchantment', slug: alias.slug, matchedAlias: alias.matchedAlias },
  },
  ...ring.effects
    .filter(
      (effect) =>
        effect.damage.length || effect.bonuses.length || effect.verboseName !== effect.name,
    )
    .map((effect) => ({
      title: effect.name,
      card: { kind: 'enchantment' as const, effect, originName: ring.name },
    })),
] satisfies { title: string; card: CardReference<'enchantment'> }[]

const additionalExamples = [
  ...GALLERY_PLACE_VENDORS.filter((vendor) => vendor.event || vendor.itemLists.length).map(
    ({ slug, name, event }) => ({
      title: event ? 'Vendor at an event' : 'Vendor in a quest',
      card: { kind: 'vendor' as const, slug, name },
    }),
  ),
  { title: 'Quest with sellers', card: { kind: 'quest', slug: GALLERY_SELLER_QUEST.slug } },
  ...['legacy-craftable-ring', 'unverified-note', 'noted-damage'].map((slug) => {
    const item = galleryItemBySlug(gallerySlug(slug))
    return { title: item.name, card: { kind: 'item' as const, slug: item.slug } }
  }),
  {
    title: 'Crafting slot augment',
    card: { kind: 'augment', slug: GREEN_STEEL_AUGMENT.slug },
  },
  {
    title: 'Described augment',
    card: {
      kind: 'augment',
      slug: GALLERY_AUGMENT_DETAILS.find((augment) => augment.description)!.slug,
    },
  },
] satisfies { title: string; card: CardReference }[]
export const GALLERY_CARDS = [
  ...Object.values(references),
  ...enchantmentExamples,
  ...additionalExamples,
].flatMap(({ title, card }) =>
  card.kind === 'hint'
    ? []
    : [
        {
          section: 'cards' as const,
          title: title + ' card',
          card,
          branch: 'Detail pane and tooltip for the same reference.',
        },
      ],
)
