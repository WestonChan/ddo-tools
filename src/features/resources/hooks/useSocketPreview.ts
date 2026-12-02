import { useCallback, useState } from 'react'
import {
  EMPTY_SOCKET_PICKS,
  type SocketPicksInput,
  type SocketPicks,
  type SocketPick,
} from '../components/detail/socketPicks'

export function useSocketPreview(
  initialPicks: SocketPicks = EMPTY_SOCKET_PICKS,
): Extract<SocketPicksInput, { kind: 'preview' }> {
  const [picks, setPicks] = useState(initialPicks)
  const clear = useCallback((key: string) => {
    setPicks((previous) => picksWithoutSocket(previous, key))
  }, [])
  const choose = useCallback((key: string, pick: SocketPick) => {
    setPicks((previous) => {
      const next = picksWithoutSocket(previous, key)
      next.set(key, { ...pick, recipePosition: 0 })
      return next
    })
  }, [])
  const clearAll = useCallback(() => setPicks(EMPTY_SOCKET_PICKS), [])
  return {
    kind: 'preview',
    picks,
    choose,
    clear,
    clearAll,
  }
}

function picksWithoutSocket(picks: SocketPicks, key: string): Map<string, SocketPick> {
  return new Map(
    [...picks].filter(([socketKey]) => socketKey !== key && !socketKey.startsWith(`${key}/`)),
  )
}
