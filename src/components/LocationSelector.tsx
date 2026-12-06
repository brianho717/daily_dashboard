import { ChevronDown, LocateFixed, MapPin, Sparkles } from 'lucide-react'
import type {
  DepartureRegion,
  LocationConfig,
  NearbySuggestion,
  UserLocationInfo,
} from '../types/dashboard'
import { DEPARTURE_REGIONS, formatDistance, haversineDistanceMeters } from '../utils/location'

interface LocationSelectorProps {
  locations: LocationConfig[]
  activeLocationId: string
  onSelectLocation: (locationId: string) => void
  showRegions: boolean
  activeRegion: DepartureRegion
  onSelectRegion: (region: DepartureRegion) => void
  userLocation: UserLocationInfo
  nearbySuggestions: NearbySuggestion[]
  onSelectSuggestion: (location: LocationConfig) => void
}

export function LocationSelector({
  locations,
  activeLocationId,
  onSelectLocation,
  showRegions,
  activeRegion,
  onSelectRegion,
  userLocation,
  nearbySuggestions,
  onSelectSuggestion,
}: LocationSelectorProps) {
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

  const getDistanceSuffix = (loc: LocationConfig): string => {
    if (
      userLocation.status !== 'located' ||
      userLocation.lat === null ||
      userLocation.lng === null ||
      typeof loc.lat !== 'number' ||
      typeof loc.lng !== 'number'
    ) {
      return ''
    }
    const meters = haversineDistanceMeters(userLocation.lat, userLocation.lng, loc.lat, loc.lng)
    return ` · 約 ${formatDistance(meters)}`
  }

  return (
    <div className="mt-2.5 space-y-2">
      {/* Departure Region Filter (only on 常用 tab) */}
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
                onClick={() => onSelectRegion(region)}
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

      {/* Location Dropdown */}
      <div>
        <label htmlFor="location-dropdown" className="sr-only">
          選擇路線起點與目的地
        </label>
        <div className="surface-card relative flex items-center rounded-2xl transition-colors focus-within:ring-2 focus-within:ring-sky-500/40">
          <MapPin
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400"
          />
          <select
            id="location-dropdown"
            value={activeLocationId}
            onChange={(e) => onSelectLocation(e.target.value)}
            className="min-h-[48px] w-full cursor-pointer appearance-none rounded-2xl bg-transparent py-2.5 pr-10 pl-10 text-[15px] font-semibold text-slate-900 outline-none dark:text-slate-100"
          >
            {visibleLocations.map((loc) => (
              <option
                key={loc.id}
                value={loc.id}
                className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
              >
                {loc.name}（{loc.routes.length} 條路線{getDistanceSuffix(loc)}）
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-3.5 h-4.5 w-4.5 shrink-0 text-slate-400 dark:text-slate-500"
          />
        </div>
      </div>

      {/* Nearby Route Suggestions Banner (when GPS located on 常用 tab) */}
      {showRegions &&
        userLocation.status === 'located' &&
        nearbySuggestions.length > 0 && (
          <div
            id="nearby-suggestions"
            className="rounded-2xl bg-sky-50/90 px-3 py-2.5 dark:bg-sky-500/10"
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>
                {userLocation.isOutsideHk
                  ? '最接近香港上車點建議'
                  : `最接近你的上車路線（${userLocation.region} · ${userLocation.district}）`}
              </span>
            </div>
            <div className="scrollbar-none flex gap-1.5 overflow-x-auto pb-0.5">
              {nearbySuggestions.map(({ location, distanceText }) => {
                const isCurrent = location.id === activeLocationId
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
