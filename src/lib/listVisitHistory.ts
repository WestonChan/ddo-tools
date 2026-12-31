import type { HistoryState, RouterHistory } from '@tanstack/react-router'

declare module '@tanstack/react-router' {
  interface HistoryState {
    listVisitId?: string
  }
}

type ListLanding = (href: string) =>
  | {
      href: string
      state?: HistoryState
      isAlreadyShown: boolean
    }
  | undefined
const landingByHistory = new WeakMap<RouterHistory, ListLanding | undefined>()
const addressWrite = Symbol('addressWrite')
type NavigationState = HistoryState & { [addressWrite]?: boolean }

export function listAddressWriteState(state: HistoryState, listVisitId: string): NavigationState {
  return { ...state, listVisitId, [addressWrite]: true }
}

export function attachListLanding(history: RouterHistory, landing: ListLanding): () => void {
  landingByHistory.set(history, landing)
  return () => {
    if (landingByHistory.get(history) === landing) landingByHistory.set(history, undefined)
  }
}

export function listVisitHistory(history: RouterHistory): RouterHistory {
  if (landingByHistory.has(history)) return history
  landingByHistory.set(history, undefined)
  const { push, replace } = history
  function navigation(isPush: boolean): RouterHistory['push'] {
    return (href, state: NavigationState | undefined, options) => {
      const { [addressWrite]: isAddressWrite, listVisitId, ...callerState } = state ?? {}
      if (!isPush && isAddressWrite) return replace(href, { ...callerState, listVisitId }, options)
      const landing = landingByHistory.get(history)?.(href)
      const commit = isPush && !landing?.isAlreadyShown ? push : replace
      commit(landing?.href ?? href, { ...landing?.state, ...callerState }, options)
    }
  }
  history.push = navigation(true)
  history.replace = navigation(false)
  return history
}
