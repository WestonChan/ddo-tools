import { useState } from 'react'
import { useMatches } from '@tanstack/react-router'
import { usePersistedState } from '../hooks'
import { createPersistedValue, createPersistedValueFamily } from '../lib/persistedState'

function booleanOrUndefined(candidate: unknown): boolean | undefined {
  return typeof candidate === 'boolean' ? candidate : undefined
}

const sharedNavBarExpandedStore = createPersistedValue<boolean>({
  storageArea: 'localStorage',
  storageKey: 'ddo-nav-bar-expanded',
  codec: 'json',
  defaultValue: true,
  validatedValue: booleanOrUndefined,
})

const navBarExpandedStoreForPage = createPersistedValueFamily<string, boolean>({
  storageArea: 'localStorage',
  storageKeyFor: (routeId) => `ddo-nav-bar-expanded:${routeId}`,
  codec: 'json',
  defaultValue: false,
  validatedValue: booleanOrUndefined,
})

export function useNavBarExpansion(isNarrowWindow: boolean): {
  isNavBarExpanded: boolean
  setIsNavBarExpanded: (isExpanded: boolean) => void
} {
  const pageStartingCollapsed = useMatches().find(
    (match) => match.staticData.shouldStartWithNavBarCollapsed,
  )
  const navBarExpandedStore = pageStartingCollapsed
    ? navBarExpandedStoreForPage(pageStartingCollapsed.routeId)
    : sharedNavBarExpandedStore
  const isExpandedInWideWindow = usePersistedState(navBarExpandedStore)
  const [narrowWindowExpansion, setNarrowWindowExpansion] = useState({
    isExpanded: false,
    isNarrowWindow,
    navBarExpandedStore,
  })

  if (
    narrowWindowExpansion.isNarrowWindow !== isNarrowWindow ||
    narrowWindowExpansion.navBarExpandedStore !== navBarExpandedStore
  ) {
    setNarrowWindowExpansion({ isExpanded: false, isNarrowWindow, navBarExpandedStore })
  }

  function setIsNavBarExpanded(isExpanded: boolean): void {
    navBarExpandedStore.save(isExpanded)
    setNarrowWindowExpansion({ isExpanded, isNarrowWindow, navBarExpandedStore })
  }

  return {
    isNavBarExpanded: isNarrowWindow ? narrowWindowExpansion.isExpanded : isExpandedInWideWindow,
    setIsNavBarExpanded,
  }
}
