import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import rawConfig from './config/dashboard.config.json'
import { BusRouteCard } from './components/BusRouteCard'
import { LocationSelector } from './components/LocationSelector'
import { RefreshBar } from './components/RefreshBar'
import { SettingsModal } from './components/SettingsModal'
import { TabBar } from './components/TabBar'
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

function loadSavedLocations(): Partial<Record<TabId, string>> {
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as Partial<Record<TabId, string>>
  } catch {
    return {}
  }
}

function getInitialSelectedLocations(): Record<TabId, string> {
  const saved = loadSavedLocations()
  const initial = {} as Record<TabId, string>
  for (const tab of config.tabs) {
    const savedId = saved[tab.id]
    const valid = tab.locations.some((loc) => loc.id === savedId)
    initial[tab.id] = valid && savedId ? savedId : tab.locations[0]?.id ?? ''
  }
  return initial
}

function getInitialRegions(
  initialLocations: Record<TabId, string>,
): Record<TabId, DepartureRegion> {
  const regions = {} as Record<TabId, DepartureRegion>
  for (const tab of config.tabs) {
    const loc = tab.locations.find((l) => l.id === initialLocations[tab.id])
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

  const [scheduledTab, setScheduledTab] = useState<TabId>(() =>
    getDefaultTabByTime(loadSavedSettings()),
  )
  const lastScheduledTabRef = useRef<TabId>(scheduledTab)
  const [activeTabId, setActiveTabId] = useState<TabId>(() =>
    getDefaultTabByTime(loadSavedSettings()),
  )
  const [selectedLocations, setSelectedLocations] = useState<Record<TabId, string>>(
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

  const activeLocation = useMemo(() => {
    const locId = selectedLocations[activeTab.id]
    return activeTab.locations.find((l) => l.id === locId) ?? activeTab.locations[0]
  }, [activeTab, selectedLocations])

  // Dynamically discover up to 3 closest valid boarding stops (<= 1.5km) along ONLY the defined routes in activeLocation
  useEffect(() => {
    if (
      !activeLocation ||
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
      activeLocation.routes.map(async (route) => {
        const candidates = await findNearbyStopsOnRoute(
          route,
          activeLocation.name,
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
  }, [activeLocation, userLocation])

  // Resolve active boarding stop (manual override > auto nearest within 1.5km > configured default)
  const resolvedStopsByRouteId = useMemo<Record<string, ResolvedStopInfo>>(() => {
    if (!activeLocation) return {}
    const map: Record<string, ResolvedStopInfo> = {}
    for (const route of activeLocation.routes) {
      const candidates = nearbyRouteCandidates[route.id] ?? []
      const override = manualStopOverrides[route.id]

      if (override === 'default') {
        map[route.id] = {
          stopId: route.stopId,
          stopName: route.stopName,
          stopLat: route.stopLat ?? activeLocation.lat ?? null,
          stopLng: route.stopLng ?? activeLocation.lng ?? null,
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
      } else if (candidates.length > 0 && candidates[0].stopId !== route.stopId) {
        const nearest = candidates[0]
        map[route.id] = {
          stopId: nearest.stopId,
          stopName: nearest.stopName,
          stopLat: nearest.lat,
          stopLng: nearest.lng,
          isAutoNearest: true,
          isManualOverride: false,
          defaultStopName: route.stopName,
          candidates,
        }
      } else {
        map[route.id] = {
          stopId: route.stopId,
          stopName: route.stopName,
          stopLat: route.stopLat ?? activeLocation.lat ?? null,
          stopLng: route.stopLng ?? activeLocation.lng ?? null,
          isAutoNearest: false,
          isManualOverride: false,
          defaultStopName: route.stopName,
          candidates,
        }
      }
    }
    return map
  }, [activeLocation, manualStopOverrides, nearbyRouteCandidates])

  // Effective BusRouteConfig list with resolved stopId/stopName/coords for ETA fetching
  const effectiveRoutes = useMemo<BusRouteConfig[]>(() => {
    if (!activeLocation) return []
    return activeLocation.routes.map((route) => {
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
  }, [activeLocation, resolvedStopsByRouteId])

  const effectiveRoutesSignature = useMemo(
    () =>
      `${activeLocation?.id ?? ''}|${effectiveRoutes
        .map((r) => `${r.id}:${r.stopId}`)
        .join(',')}`,
    [activeLocation?.id, effectiveRoutes],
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
        const locationUpdates: Partial<Record<TabId, string>> = {}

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
            locationUpdates[tab.id] = nearest.id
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

  const handleSelectLocation = useCallback(
    (locationId: string) => {
      if (showRegions) {
        manuallyPickedTabsRef.current.add(activeTab.id)
      }
      setExpandedRouteId(null)
      setSelectedLocations((prev) => {
        const next = { ...prev, [activeTab.id]: locationId }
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
    [activeTab.id, refreshInterval, showRegions],
  )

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

      handleSelectLocation(chosen.id)
    },
    [activeTab.id, activeTab.locations, handleSelectLocation, userLocation],
  )

  const handleSelectSuggestion = useCallback(
    (location: LocationConfig) => {
      manuallyPickedTabsRef.current.add(activeTab.id)
      if (location.departureRegion) {
        const region = location.departureRegion
        setActiveRegions((prev) => ({ ...prev, [activeTab.id]: region }))
      }
      handleSelectLocation(location.id)
    },
    [activeTab.id, handleSelectLocation],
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
      const stopLat = resolved?.stopLat ?? result.config.stopLat ?? activeLocation?.lat
      const stopLng = resolved?.stopLng ?? result.config.stopLng ?? activeLocation?.lng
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
    [activeLocation, resolvedStopsByRouteId, userLocation],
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

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <WeatherHeader
        weather={weather}
        weatherLoading={weatherLoading}
        userLocation={userLocation}
        onRetryLocate={() => locateUser(true)}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onOpenSettings={() => setSettingsOpen(true)}
        scheduledTab={scheduledTab}
        isOnLeave={settings.isOnLeave}
      />

      <main className="flex-1">
        <div className="mb-1.5 px-1 pt-1">
          <span className="text-xs font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            交通資訊
          </span>
        </div>

        <div className="sticky top-0 z-10 -mx-4 bg-[#f4f5f7]/90 px-4 pt-1 pb-2 backdrop-blur-md transition-colors dark:bg-[#0b0f17]/90">
          <TabBar
            tabs={config.tabs}
            activeTabId={activeTab.id}
            onSelectTab={handleSelectTab}
          />
          <LocationSelector
            locations={activeTab.locations}
            activeLocationId={activeLocation?.id ?? ''}
            onSelectLocation={handleSelectLocation}
            showRegions={showRegions}
            activeRegion={activeRegion}
            onSelectRegion={handleSelectRegion}
            userLocation={userLocation}
            nearbySuggestions={nearbySuggestions}
            onSelectSuggestion={handleSelectSuggestion}
          />
        </div>

        <RefreshBar
          routeCount={activeLocation?.routes.length ?? 0}
          lastUpdated={lastUpdated}
          secondsUntilRefresh={secondsLeft}
          isRefreshing={etaLoading}
          onRefresh={triggerRefresh}
        />

        <section
          aria-label={`${activeTab.label} - ${activeLocation?.name ?? ''} 巴士到站時間`}
          className="space-y-3"
        >
          {sortedResults.map((result, idx) => (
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
              stopLat={activeLocation?.lat ?? null}
              stopLng={activeLocation?.lng ?? null}
              userLocation={userLocation}
              resolvedStop={resolvedStopsByRouteId[result.config.id] ?? null}
              onSelectStopOverride={(stop) =>
                handleSelectStopOverride(result.config.id, stop)
              }
            />
          ))}
        </section>
      </main>

      <footer className="mt-8 pt-2 text-center text-xs text-slate-400 dark:text-slate-600">
        資料來源：香港天文台 · 九巴 · 城巴 · 嶼巴官方開放數據
      </footer>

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
