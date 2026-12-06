import capturedArmor from '../src/features/resources/queries/fixtures/item-beholder-plate-armor.json' with { type: 'json' }
import capturedRing from '../src/features/resources/queries/fixtures/item-adversion.json' with { type: 'json' }
import capturedWeapon from '../src/features/resources/queries/fixtures/item-greatsword-of-the-fallen-age.json' with { type: 'json' }

export const focusRingItemFixture = {
  ...capturedArmor,
  slug: 'test-633',
  crafting_slots: [],
  random_effects: [],
  augment_sockets: ['blue', 'sun'].map((label, sort_order) => ({
    slot_type_slug: label,
    label,
    sort_order,
  })),
  quests: capturedArmor.quests.map((quest) => ({
    ...quest,
    chest: capturedRing.quests[0].chest,
    name: 'The Key to the Mythal',
  })),
}

export const pinnedItemFixtures = [
  {
    ...capturedArmor,
    slug: 'test-9001',
    crafting_slots: [],
    random_effects: [],
    name: 'Three Socket Armor',
    sets: [],
    augment_sockets: ['blue', 'green', 'colorless'].map((label, sort_order) => ({
      slot_type_slug: label,
      label,
      sort_order,
    })),
  },
  { ...capturedWeapon, slug: 'test-9002', name: 'Five Stat Weapon', sets: [] },
]
