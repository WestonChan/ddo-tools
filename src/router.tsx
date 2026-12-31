import {
  createBrowserHistory,
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router'
import { parsedAddressSearch, addressSearchString } from './lib/addressSearch'
import { listVisitHistory } from './lib/listVisitHistory'
import AppLayout from './app/AppLayout'
import {
  DamageCalculatorView,
  FarmChecklistView,
  LandingRoute,
  NotFoundView,
  RoutePendingView,
} from './app/routeComponents'
import {
  BuildOverviewView,
  BuildPlanView,
  CharacterView,
  ComponentGalleryView,
  GearView,
  ResourcesView,
  SettingsView,
} from './app/lazyRouteViews'

const rootRoute = createRootRoute({
  component: AppLayout,
  notFoundComponent: NotFoundView,
})

const landingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: LandingRoute,
})

const buildPlanRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'build-plan',
  component: BuildPlanView,
  staticData: { shouldShowStatsPanel: true, shouldStartWithNavBarCollapsed: true },
})

const charactersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'characters',
  component: CharacterView,
})

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'settings',
  component: SettingsView,
})

const overviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'overview',
  component: BuildOverviewView,
  staticData: { shouldShowStatsPanel: true, shouldStartWithNavBarCollapsed: true },
})

const gearRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'gear',
  component: GearView,
  staticData: { shouldShowStatsPanel: true, shouldStartWithNavBarCollapsed: true },
})

const damageCalculatorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'damage-calc',
  component: DamageCalculatorView,
})

const farmChecklistRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'farm-checklist',
  component: FarmChecklistView,
})

const resourceOptions = {
  component: ResourcesView,
  staticData: { shouldShowResources: true },
}

const resourcesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'resources',
  ...resourceOptions,
})

const resourceCategoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'resources/$category',
  ...resourceOptions,
})

const resourceDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'resources/$category/$slug',
  ...resourceOptions,
})

const componentGalleryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dev/components',
  component: ComponentGalleryView,
})

const notFoundRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$',
  component: NotFoundView,
})

const routeTree = rootRoute.addChildren([
  landingRoute,
  buildPlanRoute,
  charactersRoute,
  settingsRoute,
  overviewRoute,
  gearRoute,
  damageCalculatorRoute,
  farmChecklistRoute,
  resourcesRoute,
  resourceCategoryRoute,
  resourceDetailRoute,
  componentGalleryRoute,
  notFoundRoute,
])

const basepath = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

export function createAppRouter(
  history?: RouterHistory,
): ReturnType<typeof createRouter<typeof routeTree>> {
  return createRouter({
    routeTree,
    basepath,
    history: listVisitHistory(history ?? createBrowserHistory()),
    parseSearch: parsedAddressSearch,
    stringifySearch: addressSearchString,
    defaultPendingComponent: RoutePendingView,
    defaultPreload: 'intent',
  })
}

export const router = createAppRouter()

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
  interface StaticDataRouteOption {
    shouldShowResources?: boolean
    shouldShowStatsPanel?: boolean
    shouldStartWithNavBarCollapsed?: boolean
  }
}
