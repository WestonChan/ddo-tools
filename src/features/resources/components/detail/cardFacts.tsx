import type { ReactNode } from 'react'
import {
  AugmentSlotDisplay,
  SearchText,
  SeparatedFacts,
  type DetailCardFact,
} from '../../../../components'
import { augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import { ITEM_FIELDS } from '../itemFields'
import { slotName } from './slotName'
import { CardNumber } from './CardNumber'
import { ReferenceName } from './ReferenceName'
import type { CardReference } from './cardReferences'

export const CARD_FACTS = {
  minimumLevel: { ...ITEM_FIELDS['/minimum_level'], type: 'number' },
  gearSlot: { ...ITEM_FIELDS['/slot'], type: 'text' },
  slots: { label: 'Slots', type: 'slots' },
  level: { label: 'Level', type: 'numbers' },
  pack: { label: 'Pack', type: 'text' },
  patron: { label: 'Patron', type: 'text' },
  raid: { label: 'Raid', type: 'isYes' },
  rare: { label: 'Rare', type: 'isYes' },
  bonusType: { label: 'Type', type: 'text' },
  value: { label: 'Value', type: 'amount' },
  tier: { label: 'Tier', type: 'texts' },
  family: { label: 'Family', type: 'text' },
  craftingSystem: { label: 'Crafting system', type: 'names' },
  freeToPlay: { label: 'Free to play', type: 'text' },
  npc: { label: 'NPC', type: 'text' },
  quest: { label: 'Quest', type: 'names' },
  event: { label: 'Event', type: 'names' },
  location: { label: 'Location', type: 'text' },
  ingredients: { label: 'Ingredients', type: 'number' },
  pieces: { label: 'Pieces', type: 'number' },
  bonusTiers: { label: 'Bonus tiers', type: 'number' },
  items: { label: 'Items', type: 'number' },
  augments: { label: 'Augments', type: 'number' },
  requires: { label: 'Requires', type: 'text' },
  matches: { label: 'Matches', type: 'number' },
} as const

interface FactValues {
  text: string
  amount: string
  number: number
  numbers: readonly number[]
  isYes: boolean
  slots: readonly string[]
  texts: readonly string[]
  names: readonly (CardReference & { name: string })[]
}
type FactKey = keyof typeof CARD_FACTS
export type CardFacts = {
  [Key in FactKey]?: FactValues[(typeof CARD_FACTS)[Key]['type']] | null
}
const formatters: { [Type in keyof FactValues]: (value: FactValues[Type]) => ReactNode } = {
  text: (value) => value,
  amount: (value) =>
    value.trim() ? (
      <span className="num">
        <SearchText text={value} />
      </span>
    ) : null,
  number: (value) => (
    <span className="num">
      <CardNumber value={value} />
    </span>
  ),
  numbers: (values) => (
    <span className="num">
      <SearchText text={values.map((value) => value.toLocaleString('en-US')).join(' / ')} />
    </span>
  ),
  isYes: (isYes) => (isYes ? 'Yes' : null),
  texts: (values) => <SeparatedFacts facts={[...values]} />,
  names: (values) =>
    values.map((card, index) => (
      <ReferenceName key={index} card={card} hasInlineText>
        {card.name}
      </ReferenceName>
    )),
  slots: (slots) => (
    <span className="resources-augment-slot-display">
      {slots.map((slot, index) => (
        <AugmentSlotDisplay
          key={index}
          family={slot.toLowerCase().startsWith('isle of dread:') ? 'dino' : 'standard'}
          label={slot}
          name={slotName({
            kind: augmentSlotSymbol('standard', slot) ? 'augment_socket' : 'crafting_slot',
            label: slot,
          })}
        />
      ))}
    </span>
  ),
}
function formatValue<Type extends keyof FactValues>(
  type: Type,
  value: FactValues[Type],
): ReactNode {
  return formatters[type](value)
}
function formattedFact<Key extends FactKey>(key: Key, facts: CardFacts): ReactNode {
  const value = facts[key]
  if (value == null || (Array.isArray(value) && !value.length)) return null
  return formatValue(CARD_FACTS[key].type, value)
}
export function headerFacts(facts: CardFacts): DetailCardFact[] {
  return (Object.keys(CARD_FACTS) as FactKey[])
    .filter((key) => Object.hasOwn(facts, key))
    .map((key) => ({ label: CARD_FACTS[key].label, value: formattedFact(key, facts) }))
}
