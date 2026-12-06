import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import rawConfig from './config/dashboard.config.json'
import { BusRouteCard } from './components/BusRouteCard'
import { LocationSelector } from './components/LocationSelector'
import { RefreshBar } from './components/RefreshBar'
import { SettingsModal } from './components/SettingsModal'
import { TabBar } from './components/TabBar'
import { WeatherHeader } from './components/WeatherHeader'
import { fetchLocationEtas } from './services/busApi'
import {
  fetchHkoWeather,
  loadCachedWeather,
  saveCachedWeather,
} from './services/weatherApi'
import type {
  BusRouteEtaResult,
  DashboardConfig,
  DepartureRegion,
  LocationConfig,
  NearbySuggestion,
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
import { getDefaultTabByTime } from './utils/time'

const config = rawConfig as DashboardConfig
const LOCATION_STORAGE_KEY = 'daily_dashboard_selected_locations_v1'
const THEME_STORAGE_KEY = 'daily_dashboard_theme'
const SETTINGS_STORAGE_KEY = 'daily_dashboard_settings_v1'

const DEFAULT_SETTINGS: UserSettings = {
  bufferMinutes: 2,
  refreshIntervalSeconds: config.refreshIntervalSeconds,
  weatherStationMode: 'auto',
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
    return {
      bufferMinutes: buffer,
      refreshIntervalSeconds: refresh,
      weatherStationMode: stationMode,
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

  const [activeTabId, setActiveTabId] = useState<TabId>(() => getDefaultTabByTime())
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
  const [etaLocationId, setEtaLocationId] = useState<string>('')
  const [etaLoading, setEtaLoading] = useState<boolean>(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [secondsLeft, setSecondsLeft] = useState<number>(
    () => loadSavedSettings().refreshIntervalSeconds,
  )
  const [refreshTick, setRefreshTick] = useState<number>(0)
  const [expandedRouteId, setExpandedRouteId] = useState<string | null>(null)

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

  // Compute nearest route suggestions for any region-enabled tab (下班 & 常用) when GPS is available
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
    if (!activeLocation) return []
    if (etaLocationId !== activeLocation.id || etaResults.length === 0) {
      return activeLocation.routes.map((route) => ({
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
  }, [activeLocation, etaLocationId, etaResults])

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

  const handleUpdateSettings = useCallback((next: UserSettings) => {
    setSettings(next)
    setSecondsLeft(next.refreshIntervalSeconds)
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }, [])

  const handleResetSettings = useCallback(() => {
    handleUpdateSettings(DEFAULT_SETTINGS)
  }, [handleUpdateSettings])

  const triggerRefresh = useCallback(() => {
    setEtaLoading(true)
    setSecondsLeft(refreshInterval)
    setRefreshTick((t) => t + 1)
  }, [refreshInterval])

  // Fetch Bus ETAs whenever activeLocation or refreshTick changes
  useEffect(() => {
    if (!activeLocation) return
    const controller = new AbortController()
    const currentLocId = activeLocation.id

    fetchLocationEtas(activeLocation.routes, controller.signal)
      .then((results) => {
        if (controller.signal.aborted) return
        setEtaResults(results)
        setEtaLocationId(currentLocId)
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
  }, [activeLocation, refreshInterval, refreshTick])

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
      const stopLat = result.config.stopLat ?? activeLocation?.lat
      const stopLng = result.config.stopLng ?? activeLocation?.lng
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
    [activeLocation, userLocation],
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
        onChange={handleUpdateSettings}
        onReset={handleResetSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}

export default App
