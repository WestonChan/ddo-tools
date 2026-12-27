import { createContext, useContext } from 'react'

export const CardSearch = createContext<readonly string[]>([])

export const SearchWords = createContext<readonly string[]>([])

export function useSearchWords(): readonly string[] {
  return useContext(SearchWords)
}
