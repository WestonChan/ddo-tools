import { describe, expect, it } from 'vitest'
import { augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import capturedSlotTypes from '../../queries/fixtures/augment-slot-types-filter-families.json'
import type { Socket } from '../../queries/sockets'
import { slotName } from './slotName'

const slotTypes = capturedSlotTypes.augment_slot_types.map(({ kind, name }) => ({
  kind: kind as Socket['kind'],
  label: name,
}))

describe('slotName', () => {
  it.each([
    ['red', 'Red Augment Slot'],
    ['blue', 'Blue Augment Slot'],
    ['colorless', 'Colorless Augment Slot'],
    ['sun', 'Sun Augment Slot'],
  ])('names the ordinary augment slot %s in full as %s', (label, displayed) => {
    expect(slotName({ kind: 'augment_socket', label })).toBe(displayed)
  })

  it.each([
    ['lamordia: melancholic (accessory)', 'Lamordia: Melancholic (Accessory)'],
    ['isle of dread: fang (weapon)', 'Isle of Dread: Fang (Weapon)'],
    ['isle of dread: set bonus', 'Isle of Dread: Set Bonus'],
    ["slaver's: prefix (legendary)", "Slaver's: Prefix (Legendary)"],
    ["slaver's: bonus", "Slaver's: Bonus"],
    ['(legendary)', '(Legendary)'],
    ['of dread', 'Of Dread'],
  ])('renders the crafting slot %s as %s', (label, displayed) => {
    expect(slotName({ kind: 'crafting_slot', label })).toBe(displayed)
    expect(slotName({ kind: 'random_effect', label })).toBe(displayed)
  })

  it('takes the served name over the label', () => {
    expect(
      slotName({ kind: 'crafting_slot', label: 'crafting: tier 1', name: 'Forged in Fire' }),
    ).toBe('Forged in Fire')
    expect(slotName({ kind: 'crafting_slot', label: 'crafting: tier 1', name: null })).toBe(
      'Crafting: Tier 1',
    )
  })

  it('says Augment Slot for the served augment sockets and for no other kind', () => {
    expect(new Set(slotTypes.map((slotType) => slotType.kind))).toEqual(
      new Set(['augment_socket', 'crafting_slot']),
    )
    for (const slotType of slotTypes)
      expect(slotName(slotType).endsWith(' Augment Slot'), slotType.label).toBe(
        slotType.kind === 'augment_socket',
      )
  })

  it('finds a colour gem exactly for the served augment sockets', () => {
    for (const { kind, label } of slotTypes)
      expect(augmentSlotSymbol('standard', label) !== undefined, label).toBe(
        kind === 'augment_socket',
      )
  })
})
