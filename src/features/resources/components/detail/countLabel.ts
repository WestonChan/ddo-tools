export function countLabel(count: number, noun: string): string {
  const plural = noun === 'bonus' ? 'bonuses' : noun + 's'
  return `${count.toLocaleString('en-US')} ${count === 1 ? noun : plural}`
}
