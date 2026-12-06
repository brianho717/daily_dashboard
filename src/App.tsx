import { useCallback, useEffect, useMemo, useState } from 'react'
import rawConfig from './config/dashboard.config.json'
import { BusRouteCard } from './components/BusRouteCard'
import { LocationSelector } from './components/LocationSelector'
import { RefreshBar } from './components/RefreshBar'
import { TabBar } from './components/TabBar'
import { WeatherHeader } from './components/WeatherHeader'
import { fetchLocationEtas } from './services/busApi'
import { fetchHkoWeather } from './services/weatherApi'
import type {
  BusRouteEtaResult,
  DashboardConfig,
  TabId,
  WeatherData,
} from './types/dashboard'
import { getDefaultTabByTime } from './utils/time'

const config = rawConfig as DashboardConfig
const LOCATION_STORAGE_KEY = 'daily_dashboard_selected_locations_v1'
const THEME_STORAGE_KEY = 'daily_dashboard_theme'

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

export function App() {
  const [isDark, setIsDark] = useState<boolean>(() =>
    document.documentElement.classList.contains('dark'),
  )
  const [activeTabId, setActiveTabId] = useState<TabId>(() => getDefaultTabByTime())
  const [selectedLocations, setSelectedLocations] = useState<Record<TabId, string>>(
    getInitialSelectedLocations,
  )

  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [weatherLoading, setWeatherLoading] = useState<boolean>(true)

  const [etaResults, setEtaResults] = useState<BusRouteEtaResult[]>([])
  const [etaLocationId, setEtaLocationId] = useState<string>('')
  const [etaLoading, setEtaLoading] = useState<boolean>(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [secondsLeft, setSecondsLeft] = useState<number>(config.refreshIntervalSeconds)
  const [refreshTick, setRefreshTick] = useState<number>(0)

  const activeTab = useMemo(
    () => config.tabs.find((t) => t.id === activeTabId) ?? config.tabs[0],
    [activeTabId],
  )

  const activeLocation = useMemo(() => {
    const locId = selectedLocations[activeTab.id]
    return activeTab.locations.find((l) => l.id === locId) ?? activeTab.locations[0]
  }, [activeTab, selectedLocations])

  // Derive placeholder cards immediately when switching locations
  const displayedResults = useMemo<BusRouteEtaResult[]>(() => {
    if (!activeLocation) return []
    if (etaLocationId === activeLocation.id && etaResults.length > 0) {
      return etaResults
    }
    return activeLocation.routes.map((route) => ({
      config: route,
      arrivals: [],
      apiDestination: null,
      dataTimestamp: null,
      error: null,
    }))
  }, [activeLocation, etaLocationId, etaResults])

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

  // Fetch HKO weather on mount and every 10 minutes
  useEffect(() => {
    const controller = new AbortController()
    const loadWeather = async () => {
      try {
        const data = await fetchHkoWeather(config.weather, controller.signal)
        setWeather(data)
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
  }, [])

  const triggerRefresh = useCallback(() => {
    setEtaLoading(true)
    setSecondsLeft(config.refreshIntervalSeconds)
    setRefreshTick((t) => t + 1)
  }, [])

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
        setSecondsLeft(config.refreshIntervalSeconds)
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
  }, [activeLocation, refreshTick])

  // 1-second countdown ticker & auto-refresh every N seconds (paused when page hidden)
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setEtaLoading(true)
          setRefreshTick((t) => t + 1)
          return config.refreshIntervalSeconds
        }
        return prev - 1
      })
    }, 1000)

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setEtaLoading(true)
        setSecondsLeft(config.refreshIntervalSeconds)
        setRefreshTick((t) => t + 1)
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  const handleSelectTab = useCallback((tabId: TabId) => {
    setActiveTabId(tabId)
    setEtaLoading(true)
    setSecondsLeft(config.refreshIntervalSeconds)
  }, [])

  const handleSelectLocation = useCallback(
    (locationId: string) => {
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
      setSecondsLeft(config.refreshIntervalSeconds)
    },
    [activeTab.id],
  )

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <WeatherHeader
        weather={weather}
        weatherLoading={weatherLoading}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
      />

      <main className="flex-1">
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
          {displayedResults.map((result, idx) => (
            <BusRouteCard
              key={result.config.id}
              result={result}
              loading={etaLoading}
              index={idx}
            />
          ))}
        </section>
      </main>

      <footer className="mt-8 pt-2 text-center text-[11px] text-slate-400 dark:text-slate-600">
        資料來源：香港天文台 · 九巴 · 城巴 · 嶼巴官方開放數據
      </footer>
    </div>
  )
}

export default App
