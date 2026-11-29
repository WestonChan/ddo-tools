export function formattedItemCount(count: number): string {
  return count.toLocaleString('en-US')
}

export function itemCountLabel(count: number): string {
  return `${formattedItemCount(count)} ${count === 1 ? 'item' : 'items'}`
}
