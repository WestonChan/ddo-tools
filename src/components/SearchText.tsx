import { memo, type ReactNode } from 'react'
import { searchRanges } from '../lib/searchWords'
import './SearchText.css'

interface SearchTextProps {
  text: string
  hint?: string
  words?: readonly string[]
  start?: number
  end?: number
}

export const SearchText = memo(function SearchText({
  text,
  hint,
  words = [],
  start = 0,
  end = text.length,
}: SearchTextProps): ReactNode {
  if (hint && searchRanges(hint, words).length)
    return <mark className="search-match">{text.slice(start, end)}</mark>
  const parts: ReactNode[] = []
  let cursor = start
  for (const [from, to] of searchRanges(text, words)) {
    if (to <= start || from >= end) continue
    if (cursor < from) parts.push(text.slice(cursor, from))
    cursor = Math.min(to, end)
    parts.push(
      <mark className="search-match" key={from}>
        {text.slice(Math.max(start, from), cursor)}
      </mark>,
    )
  }
  if (!parts.length) return text.slice(start, end)
  if (cursor < end) parts.push(text.slice(cursor, end))
  return parts
})
