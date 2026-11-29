export const AUGMENT_SYMBOL_BY_SLOT: Record<string, { letter: string; appearance: string }> = {
  'standard:blue': { letter: 'B', appearance: 'blue' },
  'standard:red': { letter: 'R', appearance: 'red' },
  'standard:yellow': { letter: 'Y', appearance: 'yellow' },
  'standard:green': { letter: 'G', appearance: 'green' },
  'standard:purple': { letter: 'P', appearance: 'purple' },
  'standard:orange': { letter: 'O', appearance: 'orange' },
  'standard:colorless': { letter: 'C', appearance: 'colorless' },
  'standard:sun': { letter: 'S', appearance: 'sun' },
  'standard:moon': { letter: 'M', appearance: 'moon' },
  dino: { letter: 'D', appearance: 'dino' },
}

export function augmentSlotSymbol(
  family: string,
  label: string,
): { letter: string; appearance: string } | undefined {
  const symbolKey = family === 'dino' ? family : `${family}:${label.toLowerCase()}`
  return AUGMENT_SYMBOL_BY_SLOT[symbolKey]
}
