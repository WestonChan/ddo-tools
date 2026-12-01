const HOVER_PREFETCH_RADIUS = 12

export function hoverPrefetchNeighbours<Entry>(
  entries: readonly Entry[],
  index: number | undefined,
): Entry[] {
  if (index === undefined) return []
  return entries.slice(
    Math.max(0, index - HOVER_PREFETCH_RADIUS),
    index + HOVER_PREFETCH_RADIUS + 1,
  )
}
