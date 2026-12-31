import { useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useRouter, type HistoryState, type RegisteredRouter } from '@tanstack/react-router'
import { addressSearchString, parsedAddressSearch } from '../../lib/addressSearch'
import { attachListLanding, listAddressWriteState } from '../../lib/listVisitHistory'
import type { ListAddress } from './filters/listAddress'

const SEARCH_WRITE_INTERVAL_MS = 500
const HISTORY_WINDOW_MS = 30000
const MAXIMUM_WRITES = 59

interface ListWriteSchedule {
  request: (isSearchOnly: boolean) => void
  cancel: () => void
}

export function createListWriteSchedule(write: () => void): ListWriteSchedule {
  let nextSearch = 0
  const times: number[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  function cancel(): void {
    clearTimeout(timer)
  }
  function request(isSearchOnly: boolean): void {
    cancel()
    const now = performance.now()
    while (times.length && times[0] <= now - HISTORY_WINDOW_MS) times.shift()
    const nextWrite = times.length >= MAXIMUM_WRITES ? times[0] + HISTORY_WINDOW_MS : now
    const delay = Math.max(isSearchOnly ? nextSearch : now, nextWrite) - now
    if (delay > 0) {
      timer = setTimeout(() => request(isSearchOnly), Math.ceil(delay))
      return
    }
    if (isSearchOnly) nextSearch = now + SEARCH_WRITE_INTERVAL_MS
    times.push(now)
    write()
  }
  return { request, cancel }
}

interface Visit<List> {
  list: List
  scrollTop: number
}

export interface ListVisitStore<List> {
  snapshot: () => Visit<List>
  save: (visit: Visit<List>) => void
  setScrollTop: (scrollTop: number) => void
  subscribe: (listener: () => void) => () => void
}

interface ListPages<List> {
  address: ListAddress<List>
  store: ListVisitStore<List>
  pageAt: (router: RegisteredRouter, pathname: string) => string | null | undefined
}

interface ListVisitHooks {
  useListVisit: () => string | null
  useListLanding: (heldItemState: () => HistoryState | undefined) => void
}

interface ListVisits {
  attach: () => () => void
  subscribe: (listener: () => void) => () => void
  snapshot: () => string | null
}

function createVisits<List extends { searchQuery: string }>(
  router: RegisteredRouter,
  { address, store, pageAt }: ListPages<List>,
): ListVisits {
  const remembered = new Map<string, Visit<List>>()
  const listeners = new Set<() => void>()
  let visitId: string = crypto.randomUUID()
  let isAttached = false
  let previous = store.snapshot().list
  const schedule = createListWriteSchedule(writeAddress)

  function writeAddress(): void {
    const { pathname, searchStr, hash, state } = router.latestLocation
    if (pageAt(router, pathname) === undefined) return
    const search = address.search(store.snapshot().list)
    if (state.listVisitId === visitId && searchStr === addressSearchString(search)) return
    void router.navigate({
      to: pathname,
      search,
      hash,
      state: listAddressWriteState(state, visitId),
      replace: true,
      resetScroll: false,
    })
  }

  function settle(): void {
    schedule.cancel()
    const { pathname, state, searchStr } = router.latestLocation
    if (pageAt(router, pathname) === undefined) return
    const id = state.listVisitId
    if (id !== visitId) {
      const current = store.snapshot()
      const { hasList, list } = address.read(parsedAddressSearch(searchStr))
      if (id || hasList) {
        remembered.set(visitId, current)
        const destination = id ?? crypto.randomUUID()
        const restored = remembered.get(destination)
        remembered.delete(destination)
        if (restored) store.save(restored)
        else if (!id || !address.sameList(current.list, list)) store.save({ list, scrollTop: 0 })
        visitId = destination
        listeners.forEach((listener) => listener())
      }
    }
    previous = store.snapshot().list
    writeAddress()
  }

  function listChanged(): void {
    if (
      pageAt(router, router.latestLocation.pathname) === undefined ||
      router.latestLocation.state.listVisitId !== visitId
    )
      return
    const { list } = store.snapshot()
    const changed = (Object.keys(list) as (keyof List)[]).filter(
      (key) => list[key] !== previous[key],
    )
    previous = list
    if (changed.length) schedule.request(changed.every((key) => key === 'searchQuery'))
  }

  function attach() {
    const stopNavigation = router.subscribe('onBeforeNavigate', settle)
    settle()
    isAttached = true
    const stopChanges = store.subscribe(listChanged)
    return () => {
      isAttached = false
      stopNavigation()
      stopChanges()
      schedule.cancel()
    }
  }
  function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  return { attach, subscribe, snapshot: () => (isAttached ? visitId : null) }
}

export function createListVisitHooks<List extends { searchQuery: string }>(
  pages: ListPages<List>,
): ListVisitHooks {
  const visitsByRouter = new WeakMap<RegisteredRouter, ListVisits>()
  function useListVisit(): string | null {
    const router = useRouter()
    const [visits] = useState(() => {
      let visits = visitsByRouter.get(router)
      if (!visits) {
        visits = createVisits(router, pages)
        visitsByRouter.set(router, visits)
      }
      return visits
    })
    useLayoutEffect(() => visits.attach(), [visits])
    return useSyncExternalStore(visits.subscribe, visits.snapshot, visits.snapshot)
  }

  function useListLanding(heldItemState: () => HistoryState | undefined): void {
    const router = useRouter()
    useLayoutEffect(() => {
      const { pageAt, address, store } = pages
      return attachListLanding(router.history, (href) => {
        const current = router.latestLocation
        const currentItem = pageAt(router, current.pathname)
        if (currentItem === undefined) return
        const { pathname, search, hash } = new URL(href, window.location.origin)
        const target = router.parseLocation({ href, pathname, search, hash, state: current.state })
        const targetItem = pageAt(router, target.pathname)
        if (targetItem === undefined) return
        const { hasList, list } = address.read(parsedAddressSearch(target.searchStr))
        const held =
          targetItem === null && hasList && currentItem !== null ? heldItemState() : undefined
        const landingItem = held ? currentItem : targetItem
        const shown = store.snapshot()
        const isAlreadyShown =
          landingItem === currentItem &&
          target.hash === current.hash &&
          (!hasList || address.sameList(shown.list, list))
        if (isAlreadyShown && targetItem === null && shown.scrollTop !== 0) store.setScrollTop(0)
        return {
          href: held ? router.history.location.pathname + search + hash : href,
          state: isAlreadyShown ? current.state : held,
          isAlreadyShown,
        }
      })
    }, [router, heldItemState])
  }

  return { useListVisit, useListLanding }
}
