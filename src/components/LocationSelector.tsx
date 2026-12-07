import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, LocateFixed, MapPin, RotateCcw, Sparkles } from 'lucide-react'
import type {
  DepartureRegion,
  LocationConfig,
  NearbySuggestion,
  UserLocationInfo,
} from '../types/dashboard'
import { DEPARTURE_REGIONS, formatDistance, haversineDistanceMeters } from '../utils/location'

interface LocationSelectorProps {
  locations: LocationConfig[]
  selectedLocationIds: string[]
  onApplyLocations: (locationIds: string[]) => void
  onResetLocations: () => void
  showRegions: boolean
  activeRegion: DepartureRegion
  onSelectRegion: (region: DepartureRegion) => void
  userLocation: UserLocationInfo
  nearbySuggestions: NearbySuggestion[]
  onSelectSuggestion: (location: LocationConfig) => void
  totalRouteCount: number
}

export function LocationSelector({
  locations,
  selectedLocationIds,
  onApplyLocations,
  onResetLocations,
  showRegions,
  activeRegion,
  onSelectRegion,
  userLocation,
  nearbySuggestions,
  onSelectSuggestion,
  totalRouteCount,
}: LocationSelectorProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [draftIds, setDraftIds] = useState<string[]>([])
  const draftIdsRef = useRef<string[]>([])
  const dropdownRef = useRef<HTMLDivElement>(null)

  const commitAndClose = useCallback(() => {
    const picked = draftIdsRef.current
    if (picked.length > 0) {
      onApplyLocations(picked)
    }
    draftIdsRef.current = []
    setDraftIds([])
    setDropdownOpen(false)
  }, [onApplyLocations])

  const cancelAndClose = useCallback(() => {
    draftIdsRef.current = []
    setDraftIds([])
    setDropdownOpen(false)
  }, [])

  const toggleDropdown = () => {
    if (dropdownOpen) {
      commitAndClose()
    } else {
      draftIdsRef.current = []
      setDraftIds([])
      setDropdownOpen(true)
    }
  }

  const toggleDraftLocation = (locationId: string) => {
    setDraftIds((prev) => {
      const next = prev.includes(locationId)
        ? prev.filter((id) => id !== locationId)
        : [...prev, locationId]
      draftIdsRef.current = next
      return next
    })
  }

  useEffect(() => {
    if (!dropdownOpen) return
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        commitAndClose()
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelAndClose()
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [dropdownOpen, commitAndClose, cancelAndClose])

  // Filter & sort by proximity when region filtering is active
  const visibleLocations = showRegions
    ? locations
        .filter((loc) => loc.departureRegion === activeRegion)
        .slice()
        .sort((a, b) => {
          if (
            userLocation.status === 'located' &&
            userLocation.lat !== null &&
            userLocation.lng !== null &&
            typeof a.lat === 'number' &&
            typeof a.lng === 'number' &&
            typeof b.lat === 'number' &&
            typeof b.lng === 'number'
          ) {
            const da = haversineDistanceMeters(userLocation.lat, userLocation.lng, a.lat, a.lng)
            const db = haversineDistanceMeters(userLocation.lat, userLocation.lng, b.lat, b.lng)
            return da - db
          }
          return 0
        })
    : locations

  const getDistanceText = (loc: LocationConfig): string | null => {
    if (
      userLocation.status !== 'located' ||
      userLocation.lat === null ||
      userLocation.lng === null ||
      typeof loc.lat !== 'number' ||
      typeof loc.lng !== 'number'
    ) {
      return null
    }
    const meters = haversineDistanceMeters(userLocation.lat, userLocation.lng, loc.lat, loc.lng)
    return `約 ${formatDistance(meters)}`
  }

  const selectedLocations = locations.filter((loc) => selectedLocationIds.includes(loc.id))
  const isMultiSelected = selectedLocations.length > 1
  const singleLocation = selectedLocations[0] ?? visibleLocations[0] ?? null
  const singleDistanceText = singleLocation ? getDistanceText(singleLocation) : null

  return (
    <div className="mt-2.5 space-y-2">
      {/* Departure Region Filter (on 常用 & 收工 tabs) */}
      {showRegions && (
        <div
          role="radiogroup"
          aria-label="選擇出發地區"
          className="grid grid-cols-4 gap-1.5"
        >
          {DEPARTURE_REGIONS.map((region) => {
            const isSelected = region === activeRegion
            const isUserRegion =
              userLocation.status === 'located' &&
              !userLocation.isOutsideHk &&
              userLocation.region === region
            const count = locations.filter((l) => l.departureRegion === region).length

            return (
              <button
                key={region}
                id={`region-${region}`}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={count === 0}
                onClick={() => {
                  cancelAndClose()
                  onSelectRegion(region)
                }}
                className={`relative flex min-h-[36px] items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold transition-all active:scale-[0.97] disabled:opacity-40 ${
                  isSelected
                    ? 'bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-slate-950'
                    : 'surface-card text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {isUserRegion && (
                  <LocateFixed
                    aria-hidden="true"
                    className={`h-3 w-3 shrink-0 ${
                      isSelected
                        ? 'text-sky-100 dark:text-slate-950'
                        : 'text-sky-600 dark:text-sky-400'
                    }`}
                  />
                )}
                <span>{region}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Multi-Select Location Dropdown (start fresh on open, apply on close) */}
      <div ref={dropdownRef} className="relative">
        <button
          id="location-dropdown"
          type="button"
          aria-haspopup="listbox"
          aria-expanded={dropdownOpen}
          aria-label="選擇路線起點與目的地（可多選）"
          onClick={toggleDropdown}
          className={`surface-card flex min-h-[52px] w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left transition-colors ${
            dropdownOpen ? 'ring-2 ring-sky-500/45' : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
          }`}
        >
          <MapPin
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
          />
          <div className="min-w-0 flex-1">
            {isMultiSelected ? (
              <>
                <div className="text-[15px] leading-snug font-semibold text-slate-900 dark:text-slate-100">
                  已選 {selectedLocations.length} 個地點（共 {totalRouteCount} 條路線）
                </div>
                <div className="mt-0.5 text-xs leading-snug font-medium break-words text-slate-500 dark:text-slate-400">
                  {selectedLocations.map((loc) => loc.name).join('、')}
                </div>
              </>
            ) : (
              <>
                <div className="text-[15px] leading-snug font-semibold break-words text-slate-900 dark:text-slate-100">
                  {singleLocation?.name ?? '選擇路線'}
                </div>
                {singleLocation && (
                  <div className="font-tabular mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>{singleLocation.routes.length} 條路線</span>
                    {singleDistanceText && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{singleDistanceText}</span>
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
          <ChevronDown
            aria-hidden="true"
            className={`h-4.5 w-4.5 shrink-0 text-slate-400 transition-transform dark:text-slate-500 ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {dropdownOpen && (
          <div
            role="listbox"
            aria-multiselectable="true"
            aria-label="路線起點與目的地清單（可多選）"
            className="surface-card absolute inset-x-0 top-full z-30 mt-1.5 flex max-h-[58dvh] flex-col overflow-hidden rounded-2xl shadow-xl ring-1 ring-slate-200/80 dark:ring-slate-700/80"
          >
            {/* Dropdown Sticky Action Bar */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/90">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {draftIds.length > 0
                  ? `已選取 ${draftIds.length} 項（關閉即套用）`
                  : '點選所需路線（可多選）'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  id="location-reset-all-btn"
                  type="button"
                  onClick={() => {
                    cancelAndClose()
                    onResetLocations()
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-200/80 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-300/80 active:scale-95 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <RotateCcw className="h-3 w-3" />
                  取消所有路線
                </button>
                <button
                  id="location-done-btn"
                  type="button"
                  onClick={commitAndClose}
                  className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-sky-700 active:scale-95 dark:bg-sky-500 dark:text-slate-950"
                >
                  完成
                </button>
              </div>
            </div>

            {/* Scrollable Options */}
            <div className="flex-1 overflow-y-auto p-1.5">
              {visibleLocations.map((loc) => {
                const isPicked = draftIds.includes(loc.id)
                const isCurrentlyActive = selectedLocationIds.includes(loc.id)
                const distText = getDistanceText(loc)
                return (
                  <button
                    key={loc.id}
                    type="button"
                    role="option"
                    aria-selected={isPicked}
                    onClick={() => toggleDraftLocation(loc.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                      isPicked
                        ? 'bg-sky-50 text-sky-900 dark:bg-sky-500/15 dark:text-sky-100'
                        : 'text-slate-800 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition ${
                        isPicked
                          ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                          : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                      }`}
                    >
                      {isPicked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm leading-snug font-semibold break-words">
                          {loc.name}
                        </span>
                        {isCurrentlyActive && !isPicked && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            現正顯示
                          </span>
                        )}
                      </div>
                      <div className="font-tabular mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{loc.routes.length} 條路線</span>
                        {distText && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{distText}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Nearby Route Suggestions Banner (when GPS located on 常用 / 收工 tabs) */}
      {showRegions &&
        userLocation.status === 'located' &&
        nearbySuggestions.length > 0 && (
          <div
            id="nearby-suggestions"
            className="rounded-2xl bg-sky-50/90 px-3 py-2.5 dark:bg-sky-500/10"
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>
                {userLocation.isOutsideHk
                  ? '最接近香港上車點建議'
                  : `最接近你的上車路線（${userLocation.region} · ${userLocation.district}）`}
              </span>
            </div>
            <div className="scrollbar-none flex gap-1.5 overflow-x-auto pb-0.5">
              {nearbySuggestions.map(({ location, distanceText }) => {
                const isCurrent = selectedLocationIds.includes(location.id)
                return (
                  <button
                    key={location.id}
                    type="button"
                    onClick={() => onSelectSuggestion(location)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                      isCurrent
                        ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'bg-white text-slate-700 shadow-2xs hover:bg-sky-100/70 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="whitespace-nowrap">{location.name}</span>
                    <span
                      className={`font-tabular text-[10px] ${
                        isCurrent
                          ? 'text-sky-100 dark:text-slate-900'
                          : 'text-slate-400 dark:text-slate-400'
                      }`}
                    >
                      {distanceText}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
    </div>
  )
}
