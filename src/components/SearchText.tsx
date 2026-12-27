import { createContext, memo, useContext, type ReactNode } from 'react'
import { searchRanges, searchText } from '../lib/searchWords'
import './SearchText.css'

export const CardSearch = createContext<readonly string[]>([])

export const SearchWords = createContext<readonly string[]>([])

export function useSearchWords(): readonly string[] {
  return useContext(SearchWords)
}

export function SearchFilters({
  values,
  children,
}: {
  values?: readonly string[]
  children: ReactNode
}): ReactNode {
  const words = useSearchWords()
  if (!values?.length) return children
  return (
    <SearchWords value={[...words, ...searchText(values.join(' ')).words]}>{children}</SearchWords>
  )
}

interface SearchTextProps {
  text: ReactNode
  hint?: string
  words?: readonly string[]
  start?: number
  end?: number
}

export const SearchText = memo(function SearchText({
  text: content,
  hint,
  words: explicitWords,
  start = 0,
  end: limit,
}: SearchTextProps): ReactNode {
  const inheritedWords = useSearchWords()
  if (typeof content !== 'string' && typeof content !== 'number') return content
  const words = explicitWords ?? inheritedWords
  if (!words.length && !start && limit === undefined) return content
  const text = String(content)
  const end = limit ?? text.length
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
