import { MapPin } from 'lucide-react'
import type { LocationConfig } from '../types/dashboard'

interface LocationSelectorProps {
  locations: LocationConfig[]
  activeLocationId: string
  onSelectLocation: (locationId: string) => void
}

export function LocationSelector({
  locations,
  activeLocationId,
  onSelectLocation,
}: LocationSelectorProps) {
  return (
    <div className="mt-3">
      <div
        role="radiogroup"
        aria-label="選擇目的地或出發地點"
        className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
      >
        {locations.map((loc) => {
          const isActive = loc.id === activeLocationId
          return (
            <button
              key={loc.id}
              id={`location-${loc.id}`}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={() => onSelectLocation(loc.id)}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition-all active:scale-[0.97] ${
                isActive
                  ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/20 dark:bg-sky-500 dark:text-slate-950'
                  : 'surface-card text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/80'
              }`}
            >
              <MapPin
                className={`h-3.5 w-3.5 shrink-0 ${
                  isActive
                    ? 'text-sky-100 dark:text-slate-950'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              />
              <span className="whitespace-nowrap">{loc.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
