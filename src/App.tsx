import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LocateFixed } from 'lucide-react'
import rawConfig from './config/dashboard.config.json'
import { BottomNav, type BottomSectionId } from './components/BottomNav'
import { BusRouteCard } from './components/BusRouteCard'
import { LocationSelector } from './components/LocationSelector'
import { RefreshBar } from './components/RefreshBar'
import { SettingsModal } from './components/SettingsModal'
import { TabBar } from './components/TabBar'
import { TopAppBar } from './components/TopAppBar'
import { WeatherHeader } from './components/WeatherHeader'
import { fetchLocationEtas } from './services/busApi'
import { findNearbyStopsOnRoute } from './services/routeStopsApi'
import {
  fetchHkoWeather,
  loadCachedWeather,
  saveCachedWeather,
} from './services/weatherApi'
import type {
  BusRouteConfig,
  BusRouteEtaResult,
  DashboardConfig,
  DepartureRegion,
  LocationConfig,
  NearbySuggestion,
  ResolvedStopInfo,
  RouteStopOption,
  TabId,
  UserLocationInfo,
  UserSettings,
  WeatherData,
} from './types/dashboard'
import {
  classifyHongKongLocation,
  findNearestHkoStation,
  getNearbySuggestions,
  haversineDistanceMeters,
} from './utils/location'
import {
  DEFAULT_HOME_TIME_RANGE,
  DEFAULT_WORK_DAYS,
  DEFAULT_WORK_TIME_RANGE,
  getDefaultTabByTime,
  validateCommuteTimeRanges,
} from './utils/time'

const config = rawConfig as DashboardConfig
const LOCATION_STORAGE_KEY = 'daily_dashboard_selected_locations_v1'
const THEME_STORAGE_KEY = 'daily_dashboard_theme'
const SETTINGS_STORAGE_KEY = 'daily_dashboard_settings_v1'

const DEFAULT_SETTINGS: UserSettings = {
  bufferMinutes: 2,
  refreshIntervalSeconds: config.refreshIntervalSeconds,
  weatherStationMode: 'auto',
  workTimeRange: DEFAULT_WORK_TIME_RANGE,
  homeTimeRange: DEFAULT_HOME_TIME_RANGE,
  workDays: DEFAULT_WORK_DAYS,
  holidayAutoCommon: true,
  isOnLeave: false,
}

function loadSavedSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<UserSettings>
    const buffer =
      typeof parsed.bufferMinutes === 'number' &&
      parsed.bufferMinutes >= 1 &&
      parsed.bufferMinutes <= 10
        ? Math.round(parsed.bufferMinutes)
        : DEFAULT_SETTINGS.bufferMinutes
    const refresh =
      typeof parsed.refreshIntervalSeconds === 'number' &&
      [15, 20, 30, 60].includes(parsed.refreshIntervalSeconds)
        ? parsed.refreshIntervalSeconds
        : DEFAULT_SETTINGS.refreshIntervalSeconds
    const stationMode =
      typeof parsed.weatherStationMode === 'string' && parsed.weatherStationMode.trim()
        ? parsed.weatherStationMode
        : 'auto'
    const candidateWork = parsed.workTimeRange
    const candidateHome = parsed.homeTimeRange
    const hasValidSchedule =
      candidateWork &&
      candidateHome &&
      validateCommuteTimeRanges(candidateWork, candidateHome) === null
    const workDays = Array.isArray(parsed.workDays)
      ? Array.from(
          new Set(
            parsed.workDays.filter(
              (d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6,
            ),
          ),
        ).sort((a, b) => a - b)
      : DEFAULT_WORK_DAYS
    const holidayAutoCommon =
      typeof parsed.holidayAutoCommon === 'boolean'
        ? parsed.holidayAutoCommon
        : DEFAULT_SETTINGS.holidayAutoCommon
    const isOnLeave =
      typeof parsed.isOnLeave === 'boolean'
        ? parsed.isOnLeave
        : DEFAULT_SETTINGS.isOnLeave
    return {
      bufferMinutes: buffer,
      refreshIntervalSeconds: refresh,
      weatherStationMode: stationMode,
      workTimeRange: hasValidSchedule ? candidateWork : DEFAULT_WORK_TIME_RANGE,
      homeTimeRange: hasValidSchedule ? candidateHome : DEFAULT_HOME_TIME_RANGE,
      workDays,
      holidayAutoCommon,
      isOnLeave,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

function loadSavedLocations(): Partial<Record<TabId, string | string[]>> {
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as Partial<Record<TabId, string | string[]>>
  } catch {
    return {}
  }
}

function getInitialSelectedLocations(): Record<TabId, string[]> {
  const saved = loadSavedLocations()
  const initial = {} as Record<TabId, string[]>
  for (const tab of config.tabs) {
    const rawSaved = saved[tab.id]
    const rawIds = Array.isArray(rawSaved)
      ? rawSaved
      : typeof rawSaved === 'string' && rawSaved
        ? [rawSaved]
        : []
    const validIds = Array.from(
      new Set(rawIds.filter((id) => tab.locations.some((loc) => loc.id === id))),
    )
    const defaultId = tab.locations[0]?.id
    initial[tab.id] = validIds.length > 0 ? validIds : defaultId ? [defaultId] : []
  }
  return initial
}

function getInitialRegions(
  initialLocations: Record<TabId, string[]>,
): Record<TabId, DepartureRegion> {
  const regions = {} as Record<TabId, DepartureRegion>
  for (const tab of config.tabs) {
    const firstId = initialLocations[tab.id]?.[0]
    const loc = tab.locations.find((l) => l.id === firstId)
    regions[tab.id] = loc?.departureRegion ?? '新界'
  }
  return regions
}

function getSoonestMinutes(result: BusRouteEtaResult): number {
  if (result.error) return Number.POSITIVE_INFINITY
  const firstValid = result.arrivals.find((a) => a.eta !== null && a.minutes !== null)
  return firstValid?.minutes ?? Number.POSITIVE_INFINITY
}

export function App() {
  const [isDark, setIsDark] = useState<boolean>(() =>
    document.documentElement.classList.contains('dark'),
  )
  const [settings, setSettings] = useState<UserSettings>(loadSavedSettings)
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false)
  const [activeSection, setActiveSection] = useState<BottomSectionId>('transit')

  const [scheduledTab, setScheduledTab] = useState<TabId>(() =>
    getDefaultTabByTime(loadSavedSettings()),
  )
  const lastScheduledTabRef = useRef<TabId>(scheduledTab)
  const [activeTabId, setActiveTabId] = useState<TabId>(() =>
    getDefaultTabByTime(loadSavedSettings()),
  )
  const [selectedLocations, setSelectedLocations] = useState<Record<TabId, string[]>>(
    getInitialSelectedLocations,
  )
  const [activeRegions, setActiveRegions] = useState<Record<TabId, DepartureRegion>>(() =>
    getInitialRegions(getInitialSelectedLocations()),
  )

  const [userLocation, setUserLocation] = useState<UserLocationInfo>(() => ({
    status:
      typeof navigator !== 'undefined' && 'geolocation' in navigator
        ? 'locating'
        : 'unavailable',
    lat: null,
    lng: null,
    region: null,
    district: null,
  }))
  const manuallyPickedTabsRef = useRef<Set<TabId>>(new Set())

  // Instant stale-while-revalidate weather from localStorage cache
  const [weather, setWeather] = useState<WeatherData | null>(() => loadCachedWeather())
  const [weatherLoading, setWeatherLoading] = useState<boolean>(
    () => loadCachedWeather() === null,
  )

  const [etaResults, setEtaResults] = useState<BusRouteEtaResult[]>([])
  const [etaSignature, setEtaSignature] = useState<string>('')
  const [etaLoading, setEtaLoading] = useState<boolean>(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [secondsLeft, setSecondsLeft] = useState<number>(
    () => loadSavedSettings().refreshIntervalSeconds,
  )
  const [refreshTick, setRefreshTick] = useState<number>(0)
  const [expandedRouteId, setExpandedRouteId] = useState<string | null>(null)
  const [nearbyRouteCandidates, setNearbyRouteCandidates] = useState<
    Record<string, RouteStopOption[]>
  >({})
  const [manualStopOverrides, setManualStopOverrides] = useState<
    Record<string, RouteStopOption | 'default'>
  >({})

  const activeTab = useMemo(
    () => config.tabs.find((t) => t.id === activeTabId) ?? config.tabs[0],
    [activeTabId],
  )

  const showRegions = useMemo(
    () => activeTab.locations.some((loc) => loc.departureRegion !== undefined),
    [activeTab],
  )

  const activeRegion = activeRegions[activeTab.id] ?? '新界'

  const activeLocations = useMemo<LocationConfig[]>(() => {
    const locIds = selectedLocations[activeTab.id] ?? []
    const matched = activeTab.locations.filter((l) => locIds.includes(l.id))
    if (matched.length > 0) return matched
    return activeTab.locations[0] ? [activeTab.locations[0]] : []
  }, [activeTab, selectedLocations])

  // Deduplicate routes across multiple selected locations by (company, route, direction, stopId)
  const selectedRouteEntries = useMemo<
    Array<{ route: BusRouteConfig; location: LocationConfig }>
  >(() => {
    const seenKeys = new Set<string>()
    const entries: Array<{ route: BusRouteConfig; location: LocationConfig }> = []
    for (const loc of activeLocations) {
      for (const route of loc.routes) {
        const dedupeKey = `${route.company}:${route.route}:${route.direction}:${route.stopId}`
        if (seenKeys.has(dedupeKey)) continue
        seenKeys.add(dedupeKey)
        entries.push({ route, location: loc })
      }
    }
    return entries
  }, [activeLocations])

  const routeLocationById = useMemo<Record<string, LocationConfig>>(() => {
    const map: Record<string, LocationConfig> = {}
    for (const { route, location } of selectedRouteEntries) {
      map[route.id] = location
    }
    return map
  }, [selectedRouteEntries])

  // Dynamically discover up to 3 closest valid boarding stops (<= 1.5km) along ONLY the defined routes in activeLocations
  useEffect(() => {
    if (
      selectedRouteEntries.length === 0 ||
      userLocation.status !== 'located' ||
      userLocation.isOutsideHk ||
      userLocation.lat === null ||
      userLocation.lng === null
    ) {
      return
    }

    const controller = new AbortController()
    const userLat = userLocation.lat
    const userLng = userLocation.lng

    Promise.all(
      selectedRouteEntries.map(async ({ route, location }) => {
        const candidates = await findNearbyStopsOnRoute(
          route,
          location.name,
          userLat,
          userLng,
          controller.signal,
        )
        return [route.id, candidates] as const
      }),
    )
      .then((entries) => {
        if (controller.signal.aborted) return
        setNearbyRouteCandidates((prev) => {
          const next = { ...prev }
          for (const [id, cands] of entries) {
            next[id] = cands
          }
          return next
        })
      })
      .catch((err) => {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.error('Failed to resolve nearby route stops:', err)
        }
      })

    return () => {
      controller.abort()
    }
  }, [selectedRouteEntries, userLocation])

  // Resolve active boarding stop (manual override > auto nearest within 1.5km if meaningfully closer than default > configured default)
  const resolvedStopsByRouteId = useMemo<Record<string, ResolvedStopInfo>>(() => {
    if (selectedRouteEntries.length === 0) return {}
    const hasUserCoords =
      userLocation.status === 'located' &&
      userLocation.lat !== null &&
      userLocation.lng !== null
    const map: Record<string, ResolvedStopInfo> = {}
    for (const { route, location } of selectedRouteEntries) {
      const candidates = nearbyRouteCandidates[route.id] ?? []
      const override = manualStopOverrides[route.id]
      const defaultLat = route.stopLat ?? location.lat ?? null
      const defaultLng = route.stopLng ?? location.lng ?? null

      // Prefer user's configured default stop when it is already nearby (<= 350m)
      // or when the alternative stop is not meaningfully closer (< 200m difference),
      // preventing jittery switches between adjacent stops (e.g. 沙田第一城 vs 置富第一城).
      const defaultDistance =
        hasUserCoords &&
        userLocation.lat !== null &&
        userLocation.lng !== null &&
        typeof defaultLat === 'number' &&
        typeof defaultLng === 'number'
          ? haversineDistanceMeters(userLocation.lat, userLocation.lng, defaultLat, defaultLng)
          : null
      const nearestCandidate = candidates[0] ?? null
      const shouldAutoSwitch =
        nearestCandidate !== null &&
        nearestCandidate.stopId !== route.stopId &&
        (defaultDistance === null ||
          (defaultDistance > 350 && defaultDistance - nearestCandidate.distanceMeters >= 200))

      if (override === 'default') {
        map[route.id] = {
          stopId: route.stopId,
          stopName: route.stopName,
          stopLat: defaultLat,
          stopLng: defaultLng,
          isAutoNearest: false,
          isManualOverride: false,
          defaultStopName: route.stopName,
          candidates,
        }
      } else if (override) {
        map[route.id] = {
          stopId: override.stopId,
          stopName: override.stopName,
          stopLat: override.lat,
          stopLng: override.lng,
          isAutoNearest: false,
          isManualOverride: override.stopId !== route.stopId,
          defaultStopName: route.stopName,
          candidates,
        }
      } else if (shouldAutoSwitch) {
        map[route.id] = {
          stopId: nearestCandidate.stopId,
          stopName: nearestCandidate.stopName,
          stopLat: nearestCandidate.lat,
          stopLng: nearestCandidate.lng,
          isAutoNearest: true,
          isManualOverride: false,
          defaultStopName: route.stopName,
          candidates,
        }
      } else {
        map[route.id] = {
          stopId: route.stopId,
          stopName: route.stopName,
          stopLat: defaultLat,
          stopLng: defaultLng,
          isAutoNearest: false,
          isManualOverride: false,
          defaultStopName: route.stopName,
          candidates,
        }
      }
    }
    return map
  }, [selectedRouteEntries, manualStopOverrides, nearbyRouteCandidates, userLocation])

  // Effective BusRouteConfig list with resolved stopId/stopName/coords for ETA fetching
  const effectiveRoutes = useMemo<BusRouteConfig[]>(() => {
    return selectedRouteEntries.map(({ route }) => {
      const resolved = resolvedStopsByRouteId[route.id]
      if (!resolved || resolved.stopId === route.stopId) return route
      return {
        ...route,
        stopId: resolved.stopId,
        stopName: resolved.stopName,
        stopLat: resolved.stopLat ?? route.stopLat,
        stopLng: resolved.stopLng ?? route.stopLng,
      }
    })
  }, [selectedRouteEntries, resolvedStopsByRouteId])

  const effectiveRoutesSignature = useMemo(
    () =>
      `${activeLocations.map((l) => l.id).join('+')}|${effectiveRoutes
        .map((r) => `${r.id}:${r.stopId}`)
        .join(',')}`,
    [activeLocations, effectiveRoutes],
  )

  // Dynamic HKO weather station (respects manual station override or auto GPS nearest station)
  const preferredWeatherStation = useMemo<string | null>(() => {
    if (settings.weatherStationMode !== 'auto') {
      return settings.weatherStationMode
    }
    if (
      userLocation.status === 'located' &&
      !userLocation.isOutsideHk &&
      userLocation.lat !== null &&
      userLocation.lng !== null
    ) {
      return findNearestHkoStation(userLocation.lat, userLocation.lng)
    }
    return null
  }, [settings.weatherStationMode, userLocation])

  // Compute nearest route suggestions for any region-enabled tab (收工 & 常用) when GPS is available
  const nearbySuggestions = useMemo<NearbySuggestion[]>(() => {
    if (
      !showRegions ||
      userLocation.status !== 'located' ||
      userLocation.lat === null ||
      userLocation.lng === null
    ) {
      return []
    }
    return getNearbySuggestions(activeTab.locations, userLocation.lat, userLocation.lng, 3)
  }, [activeTab.locations, showRegions, userLocation])

  // Request browser geolocation & auto-select nearest departure region + route for all region-enabled tabs
  const locateUser = useCallback((forceAutoSelect = false) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setUserLocation({
        status: 'unavailable',
        lat: null,
        lng: null,
        region: null,
        district: null,
      })
      return
    }

    setUserLocation((prev) => ({ ...prev, status: 'locating' }))

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        const classified = classifyHongKongLocation(lat, lng)

        setUserLocation({
          status: 'located',
          lat,
          lng,
          region: classified.region,
          district: classified.district,
          isOutsideHk: classified.isOutsideHk,
        })

        const regionUpdates: Partial<Record<TabId, DepartureRegion>> = {}
        const locationUpdates: Partial<Record<TabId, string[]>> = {}

        for (const tab of config.tabs) {
          const hasRegions = tab.locations.some((loc) => loc.departureRegion !== undefined)
          if (!hasRegions) continue
          if (!forceAutoSelect && manuallyPickedTabsRef.current.has(tab.id)) continue

          const suggestions = getNearbySuggestions(tab.locations, lat, lng, 1)
          const nearest = suggestions[0]?.location
          if (nearest) {
            if (nearest.departureRegion) {
              regionUpdates[tab.id] = nearest.departureRegion
            }
            locationUpdates[tab.id] = [nearest.id]
          }
        }

        if (Object.keys(regionUpdates).length > 0) {
          setActiveRegions((prev) => ({ ...prev, ...regionUpdates }))
        }
        if (Object.keys(locationUpdates).length > 0) {
          setSelectedLocations((prev) => ({ ...prev, ...locationUpdates }))
        }
      },
      (err) => {
        setUserLocation({
          status: err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable',
          lat: null,
          lng: null,
          region: null,
          district: null,
        })
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 60_000,
      },
    )
  }, [])

  // Auto-locate on initial site open
  useEffect(() => {
    const timer = window.setTimeout(() => {
      locateUser(false)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [locateUser])

  // Derive placeholder cards & auto-sort loaded results by soonest arrival time
  const sortedResults = useMemo<BusRouteEtaResult[]>(() => {
    if (effectiveRoutes.length === 0) return []
    if (etaSignature !== effectiveRoutesSignature || etaResults.length === 0) {
      return effectiveRoutes.map((route) => ({
        config: route,
        arrivals: [],
        apiDestination: null,
        dataTimestamp: null,
        error: null,
      }))
    }
    return etaResults
      .slice()
      .sort((a, b) => getSoonestMinutes(a) - getSoonestMinutes(b))
  }, [effectiveRoutes, effectiveRoutesSignature, etaResults, etaSignature])

  // Highlight fastest route when there are >= 2 routes with valid upcoming ETAs
  const fastestRouteId = useMemo<string | null>(() => {
    const withEta = sortedResults.filter((r) => Number.isFinite(getSoonestMinutes(r)))
    if (withEta.length < 2) return null
    return withEta[0].config.id
  }, [sortedResults])

  // Toggle theme & persist
  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev
      document.documentElement.classList.toggle('dark', next)
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light')
      } catch {
        // ignore storage quota errors
      }
      return next
    })
  }, [])

  // Follow system theme changes if user hasn't manually overridden
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = (e: MediaQueryListEvent) => {
      try {
        if (!localStorage.getItem(THEME_STORAGE_KEY)) {
          document.documentElement.classList.toggle('dark', e.matches)
          setIsDark(e.matches)
        }
      } catch {
        // ignore
      }
    }
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [])

  // Coordinates for AQI (follows GPS when in auto mode inside HK, otherwise station coords)
  const weatherCoords = useMemo<{ lat: number; lng: number } | null>(() => {
    if (
      settings.weatherStationMode === 'auto' &&
      userLocation.status === 'located' &&
      !userLocation.isOutsideHk &&
      userLocation.lat !== null &&
      userLocation.lng !== null
    ) {
      return { lat: userLocation.lat, lng: userLocation.lng }
    }
    return null
  }, [settings.weatherStationMode, userLocation])

  // Fetch HKO weather + AQI on mount, on station/coords change, and every 10 minutes
  useEffect(() => {
    const controller = new AbortController()
    const loadWeather = async () => {
      try {
        const data = await fetchHkoWeather(
          config.weather,
          controller.signal,
          preferredWeatherStation,
          weatherCoords,
        )
        setWeather(data)
        saveCachedWeather(data)
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.error('Failed to fetch HKO weather:', err)
        }
      } finally {
        setWeatherLoading(false)
      }
    }
    loadWeather()
    const timer = window.setInterval(loadWeather, 10 * 60 * 1000)
    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [preferredWeatherStation, weatherCoords])

  const refreshInterval = settings.refreshIntervalSeconds

  const handleUpdateSettings = useCallback(
    (next: UserSettings) => {
      const workDaysChanged =
        settings.workDays.length !== next.workDays.length ||
        settings.workDays.some((d, i) => d !== next.workDays[i])
      const scheduleChanged =
        settings.workTimeRange.start !== next.workTimeRange.start ||
        settings.workTimeRange.end !== next.workTimeRange.end ||
        settings.homeTimeRange.start !== next.homeTimeRange.start ||
        settings.homeTimeRange.end !== next.homeTimeRange.end ||
        workDaysChanged ||
        settings.holidayAutoCommon !== next.holidayAutoCommon ||
        settings.isOnLeave !== next.isOnLeave
      setSettings(next)
      setSecondsLeft(next.refreshIntervalSeconds)
      if (scheduleChanged) {
        const nextScheduled = getDefaultTabByTime(next)
        lastScheduledTabRef.current = nextScheduled
        setScheduledTab(nextScheduled)
        setActiveTabId(nextScheduled)
        setExpandedRouteId(null)
        setEtaLoading(true)
      }
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
    },
    [settings],
  )

  const handleResetSettings = useCallback(() => {
    handleUpdateSettings(DEFAULT_SETTINGS)
  }, [handleUpdateSettings])

  // Auto-switch tab when current HK time crosses into a new commute period
  useEffect(() => {
    const syncScheduledTab = () => {
      const nextScheduled = getDefaultTabByTime(settings)
      if (nextScheduled !== lastScheduledTabRef.current) {
        lastScheduledTabRef.current = nextScheduled
        setScheduledTab(nextScheduled)
        setActiveTabId(nextScheduled)
        setExpandedRouteId(null)
        setEtaLoading(true)
        setSecondsLeft(refreshInterval)
      }
    }

    const timer = window.setInterval(syncScheduledTab, 15_000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncScheduledTab()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [settings, refreshInterval])

  const triggerRefresh = useCallback(() => {
    setEtaLoading(true)
    setSecondsLeft(refreshInterval)
    setRefreshTick((t) => t + 1)
  }, [refreshInterval])

  // Fetch Bus ETAs whenever effectiveRoutes (including auto/manual stop changes) or refreshTick changes
  useEffect(() => {
    if (effectiveRoutes.length === 0) return
    const controller = new AbortController()
    const sig = effectiveRoutesSignature

    fetchLocationEtas(effectiveRoutes, controller.signal)
      .then((results) => {
        if (controller.signal.aborted) return
        setEtaResults(results)
        setEtaSignature(sig)
        setLastUpdated(new Date())
        setSecondsLeft(refreshInterval)
      })
      .catch((err) => {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.error('Failed to fetch bus ETAs:', err)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setEtaLoading(false)
        }
      })

    return () => {
      controller.abort()
    }
  }, [effectiveRoutes, effectiveRoutesSignature, refreshInterval, refreshTick])

  // 1-second countdown ticker & auto-refresh every N seconds (paused when page hidden)
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setEtaLoading(true)
          setRefreshTick((t) => t + 1)
          return refreshInterval
        }
        return prev - 1
      })
    }, 1000)

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setEtaLoading(true)
        setSecondsLeft(refreshInterval)
        setRefreshTick((t) => t + 1)
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [refreshInterval])

  const handleSelectTab = useCallback(
    (tabId: TabId) => {
      setActiveTabId(tabId)
      setExpandedRouteId(null)
      setEtaLoading(true)
      setSecondsLeft(refreshInterval)
    },
    [refreshInterval],
  )

  const getDefaultLocationForTab = useCallback((): LocationConfig | null => {
    if (
      showRegions &&
      userLocation.status === 'located' &&
      userLocation.lat !== null &&
      userLocation.lng !== null
    ) {
      const nearest = getNearbySuggestions(
        activeTab.locations,
        userLocation.lat,
        userLocation.lng,
        1,
      )[0]?.location
      if (nearest) return nearest
    }
    return activeTab.locations[0] ?? null
  }, [activeTab.locations, showRegions, userLocation])

  const persistTabLocations = useCallback(
    (tabId: TabId, nextIds: string[]) => {
      setSelectedLocations((prev) => {
        const next = { ...prev, [tabId]: nextIds }
        try {
          localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next))
        } catch {
          // ignore
        }
        return next
      })
    },
    [],
  )

  const handleSelectSingleLocation = useCallback(
    (locationId: string) => {
      if (showRegions) {
        manuallyPickedTabsRef.current.add(activeTab.id)
      }
      setExpandedRouteId(null)
      persistTabLocations(activeTab.id, [locationId])
      setEtaLoading(true)
      setSecondsLeft(refreshInterval)
    },
    [activeTab.id, persistTabLocations, refreshInterval, showRegions],
  )

  const handleToggleLocation = useCallback(
    (locationId: string) => {
      if (showRegions) {
        manuallyPickedTabsRef.current.add(activeTab.id)
      }
      setExpandedRouteId(null)
      setSelectedLocations((prev) => {
        const current = prev[activeTab.id] ?? []
        const exists = current.includes(locationId)
        let nextIds: string[]
        if (exists) {
          nextIds = current.filter((id) => id !== locationId)
          if (nextIds.length === 0) {
            const fallback = getDefaultLocationForTab()
            nextIds = fallback ? [fallback.id] : []
          }
        } else {
          nextIds = [...current, locationId]
        }
        const next = { ...prev, [activeTab.id]: nextIds }
        try {
          localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next))
        } catch {
          // ignore
        }
        return next
      })
      setEtaLoading(true)
      setSecondsLeft(refreshInterval)
    },
    [activeTab.id, getDefaultLocationForTab, refreshInterval, showRegions],
  )

  const handleResetLocations = useCallback(() => {
    manuallyPickedTabsRef.current.delete(activeTab.id)
    const defaultLoc = getDefaultLocationForTab()
    if (!defaultLoc) return
    if (defaultLoc.departureRegion) {
      const region = defaultLoc.departureRegion
      setActiveRegions((prev) => ({ ...prev, [activeTab.id]: region }))
    }
    setExpandedRouteId(null)
    persistTabLocations(activeTab.id, [defaultLoc.id])
    setEtaLoading(true)
    setSecondsLeft(refreshInterval)
  }, [activeTab.id, getDefaultLocationForTab, persistTabLocations, refreshInterval])

  const handleSelectRegion = useCallback(
    (region: DepartureRegion) => {
      manuallyPickedTabsRef.current.add(activeTab.id)
      setActiveRegions((prev) => ({ ...prev, [activeTab.id]: region }))

      const regionLocations = activeTab.locations.filter(
        (loc) => loc.departureRegion === region,
      )
      if (regionLocations.length === 0) return

      let chosen = regionLocations[0]
      if (
        userLocation.status === 'located' &&
        userLocation.lat !== null &&
        userLocation.lng !== null
      ) {
        const userLat = userLocation.lat
        const userLng = userLocation.lng
        let minD = Number.POSITIVE_INFINITY
        for (const loc of regionLocations) {
          if (typeof loc.lat === 'number' && typeof loc.lng === 'number') {
            const d = haversineDistanceMeters(userLat, userLng, loc.lat, loc.lng)
            if (d < minD) {
              minD = d
              chosen = loc
            }
          }
        }
      }

      handleSelectSingleLocation(chosen.id)
    },
    [activeTab.id, activeTab.locations, handleSelectSingleLocation, userLocation],
  )

  const handleSelectSuggestion = useCallback(
    (location: LocationConfig) => {
      manuallyPickedTabsRef.current.add(activeTab.id)
      if (location.departureRegion) {
        const region = location.departureRegion
        setActiveRegions((prev) => ({ ...prev, [activeTab.id]: region }))
      }
      handleSelectSingleLocation(location.id)
    },
    [activeTab.id, handleSelectSingleLocation],
  )

  const getRouteDistanceMeters = useCallback(
    (result: BusRouteEtaResult): number | null => {
      if (
        userLocation.status !== 'located' ||
        userLocation.lat === null ||
        userLocation.lng === null
      ) {
        return null
      }
      const resolved = resolvedStopsByRouteId[result.config.id]
      const parentLoc = routeLocationById[result.config.id]
      const stopLat = resolved?.stopLat ?? result.config.stopLat ?? parentLoc?.lat
      const stopLng = resolved?.stopLng ?? result.config.stopLng ?? parentLoc?.lng
      if (typeof stopLat !== 'number' || typeof stopLng !== 'number') {
        return null
      }
      return haversineDistanceMeters(
        userLocation.lat,
        userLocation.lng,
        stopLat,
        stopLng,
      )
    },
    [resolvedStopsByRouteId, routeLocationById, userLocation],
  )

  const handleSelectStopOverride = useCallback(
    (routeId: string, stop: RouteStopOption | 'default') => {
      setManualStopOverrides((prev) => ({
        ...prev,
        [routeId]: stop,
      }))
      setEtaLoading(true)
      setSecondsLeft(refreshInterval)
    },
    [refreshInterval],
  )

  const handleChangeSection = useCallback((section: BottomSectionId) => {
    setActiveSection(section)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  const locationStatusText =
    userLocation.status === 'locating'
      ? '正在取得現時位置…'
      : userLocation.status === 'located'
        ? userLocation.isOutsideHk
          ? `香港以外（最近：${userLocation.region}）`
          : `${userLocation.region} · ${userLocation.district}`
        : userLocation.status === 'denied'
          ? '未允許定位權限'
          : '未能取得定位'

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+88px)]">
      <TopAppBar
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onOpenSettings={() => setSettingsOpen(true)}
        scheduledTab={scheduledTab}
        isOnLeave={settings.isOnLeave}
      />

      <main className="flex-1">
        {activeSection === 'weather' ? (
          <WeatherHeader
            weather={weather}
            weatherLoading={weatherLoading}
            userLocation={userLocation}
            onRetryLocate={() => locateUser(true)}
          />
        ) : (
          <>
            <div className="mb-1.5 flex items-center justify-between px-1 pt-1">
              <span className="text-xs font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                交通資訊
              </span>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <LocateFixed
                  className={`h-3 w-3 shrink-0 ${
                    userLocation.status === 'located'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : userLocation.status === 'locating'
                        ? 'animate-pulse text-sky-500'
                        : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="max-w-[165px] truncate font-medium">
                  {locationStatusText}
                </span>
                <button
                  type="button"
                  onClick={() => locateUser(true)}
                  disabled={userLocation.status === 'locating'}
                  className="font-semibold text-sky-600 transition hover:underline disabled:opacity-50 dark:text-sky-400"
                >
                  {userLocation.status === 'locating' ? '定位中' : '重定'}
                </button>
              </div>
            </div>

            <div className="sticky top-0 z-10 -mx-4 bg-[#f4f5f7]/90 px-4 pt-1 pb-2 backdrop-blur-md transition-colors dark:bg-[#0b0f17]/90">
              <TabBar
                tabs={config.tabs}
                activeTabId={activeTab.id}
                onSelectTab={handleSelectTab}
              />
              <LocationSelector
                locations={activeTab.locations}
                selectedLocationIds={activeLocations.map((l) => l.id)}
                onToggleLocation={handleToggleLocation}
                onResetLocations={handleResetLocations}
                showRegions={showRegions}
                activeRegion={activeRegion}
                onSelectRegion={handleSelectRegion}
                userLocation={userLocation}
                nearbySuggestions={nearbySuggestions}
                onSelectSuggestion={handleSelectSuggestion}
                totalRouteCount={effectiveRoutes.length}
              />
            </div>

            <RefreshBar
              routeCount={effectiveRoutes.length}
              lastUpdated={lastUpdated}
              secondsUntilRefresh={secondsLeft}
              isRefreshing={etaLoading}
              onRefresh={triggerRefresh}
            />

            <section
              aria-label={`${activeTab.label} - ${activeLocations.map((l) => l.name).join('、')} 巴士到站時間`}
              className="space-y-3"
            >
              {sortedResults.map((result, idx) => {
                const parentLoc = routeLocationById[result.config.id]
                return (
                  <BusRouteCard
                    key={result.config.id}
                    result={result}
                    loading={etaLoading}
                    index={idx}
                    isFastest={result.config.id === fastestRouteId}
                    isExpanded={expandedRouteId === result.config.id}
                    onToggleExpand={() =>
                      setExpandedRouteId((prev) =>
                        prev === result.config.id ? null : result.config.id,
                      )
                    }
                    distanceMeters={getRouteDistanceMeters(result)}
                    bufferMinutes={settings.bufferMinutes}
                    stopLat={parentLoc?.lat ?? null}
                    stopLng={parentLoc?.lng ?? null}
                    userLocation={userLocation}
                    resolvedStop={resolvedStopsByRouteId[result.config.id] ?? null}
                    onSelectStopOverride={(stop) =>
                      handleSelectStopOverride(result.config.id, stop)
                    }
                  />
                )
              })}
            </section>
          </>
        )}
      </main>

      <footer className="mt-8 pt-2 text-center text-xs text-slate-400 dark:text-slate-600">
        資料來源：香港天文台 · 九巴 · 城巴 · 嶼巴官方開放數據
      </footer>

      <BottomNav
        activeSection={activeSection}
        onChangeSection={handleChangeSection}
        temperature={weather?.temperature ?? null}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        scheduledTab={scheduledTab}
        onChange={handleUpdateSettings}
        onReset={handleResetSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}

export default App
