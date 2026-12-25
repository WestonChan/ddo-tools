export function foldedCountLabel(hiddenCount: number): string | null {
  return hiddenCount > 0 ? `+${hiddenCount} more` : null
}
