import type { HistoryState, RouterHistory } from '@tanstack/react-router'

declare module '@tanstack/react-router' {
  interface HistoryState {
    listVisitId?: string
  }
}

type ListLanding = (href: string) => { href: string; state?: HistoryState } | undefined
const landingByHistory = new WeakMap<RouterHistory, ListLanding>()

export function attachListLanding(history: RouterHistory, landing: ListLanding): () => void {
  landingByHistory.set(history, landing)
  return () => {
    if (landingByHistory.get(history) === landing) landingByHistory.delete(history)
  }
}

export function listVisitHistory(history: RouterHistory): RouterHistory {
  const { push, replace } = history
  function navigation(isPush: boolean): RouterHistory['push'] {
    return (href, state: HistoryState | undefined, options) => {
      const landing = state?.listVisitId ? undefined : landingByHistory.get(history)?.(href)
      const target = landing?.href ?? href
      const current = history.location
      const isRepeated =
        !!current.state.listVisitId && (target === current.pathname || target === current.href)
      const commit = isPush && !isRepeated ? push : replace
      commit(target, landing?.state ? { ...state, ...landing.state } : state, options)
    }
  }
  history.push = navigation(true)
  history.replace = navigation(false)
  return history
}
