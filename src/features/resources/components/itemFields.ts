export const ITEM_FIELDS = {
  '/minimum_level': { label: 'ML' },
  '/slot': { label: 'Gear slot' },
  '/category': { label: 'Category' },
  '/material': { label: 'Material' },
  '/race_required': { label: 'Race' },
  '/enhancement_bonus': { label: 'Enhancement Bonus' },
  '/weapon/weapon_type': { label: 'Type' },
  '/weapon/proficiency': { label: 'Proficiency' },
  '/weapon/handedness': { label: 'Handedness' },
  '/weapon/attack_abilities': { label: 'Attack mod' },
  '/weapon/damage_abilities': { label: 'Damage mod' },
  '/weapon/damage': { label: 'Damage' },
  '/weapon/critical': { label: 'Critical' },
  '/armor/armor_type': { label: 'Armor type' },
  '/armor/armor_bonus': { label: 'Armor bonus' },
  '/armor/shield_bonus': { label: 'Shield bonus' },
  '/armor/max_dex_bonus': { label: 'Max Dex bonus' },
  '/armor/damage_reduction': { label: 'Damage reduction', displayLabel: 'DR' },
  '/armor/armor_check_penalty': { label: 'Armor check penalty', displayLabel: 'Check penalty' },
  '/armor/arcane_spell_failure': { label: 'Arcane spell failure', displayLabel: 'Spell failure' },
  '/armor/adamantine_body': { label: 'Adamantine body' },
  '/armor/mithral_body': { label: 'Mithral body' },
} as const

export function itemFieldLabel(path: string): string | undefined {
  const key = path.replace(/\/\d+$/, '')
  if (!Object.hasOwn(ITEM_FIELDS, key)) return undefined
  const field = ITEM_FIELDS[key as keyof typeof ITEM_FIELDS]
  return 'displayLabel' in field ? field.displayLabel : field.label
}
