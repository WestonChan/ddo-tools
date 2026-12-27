type TextRange = [number, number]

const alphanumeric = /[\p{Alphabetic}\p{Number}]/u

export function searchText(text: string): {
  normalized: string
  words: string[]
  offsets: TextRange[]
} {
  const characters = Array.from(text.matchAll(/[^'’]/gu))
  let normalized = ''
  const offsets: TextRange[] = []
  let shouldSeparate = false
  for (const [index, match] of characters.entries()) {
    const character = match[0]
    const isSign = character === '+' && /[0-9]/.test(characters[index + 1]?.[0] ?? '')
    if (!alphanumeric.test(character)) {
      shouldSeparate = true
      if (!isSign) continue
    }
    if (shouldSeparate && normalized) {
      normalized += ' '
      offsets.push([match.index, match.index])
    }
    shouldSeparate = false
    for (const lower of character.toLowerCase()) {
      if (!isSign && !alphanumeric.test(lower)) continue
      normalized += lower
      for (let unit = 0; unit < lower.length; unit++)
        offsets.push([match.index, match.index + character.length])
    }
  }
  return { normalized, words: normalized ? [...new Set(normalized.split(' '))] : [], offsets }
}

export function searchRanges(text: string, words: readonly string[]): TextRange[] {
  if (!words.length || !text) return []
  const { normalized, offsets } = searchText(text)
  const hits: TextRange[] = []
  for (const word of words) {
    if (!word) continue
    let start = normalized.indexOf(word)
    while (start !== -1) {
      hits.push([offsets[start][0], offsets[start + word.length - 1][1]])
      start = normalized.indexOf(word, start + 1)
    }
  }
  const ranges: TextRange[] = []
  for (const hit of hits.sort(([a], [b]) => a - b)) {
    const last = ranges.at(-1)
    if (last && last[1] > hit[0]) last[1] = Math.max(last[1], hit[1])
    else ranges.push(hit)
  }
  return ranges
}
