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
  const chooseRecipe = useCallback((key: string, position: number) => {
    setPicks((previous) => {
      const pick = previous.get(key)
      if (!pick) return previous
      const recipes = pick.kind === 'option' ? pick.option.recipes : pick.augment.recipes
      if (!Number.isInteger(position) || position < 0 || position >= recipes.length) return previous
      return new Map(previous).set(key, { ...pick, recipePosition: position })
    })
  }, [])
  return {
    kind: 'preview',
    picks,
    choose,
    chooseRecipe,
    clear,
    clearAll,
  }
}

function picksWithoutSocket(picks: SocketPicks, key: string): Map<string, SocketPick> {
  return new Map(
    [...picks].filter(([socketKey]) => socketKey !== key && !socketKey.startsWith(`${key}/`)),
  )
}
