import { ChevronDown, MapPin } from 'lucide-react'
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
    <div className="mt-2.5">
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
          {locations.map((loc) => (
            <option
              key={loc.id}
              value={loc.id}
              className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
            >
              {loc.name}（{loc.routes.length} 條路線）
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 h-4.5 w-4.5 shrink-0 text-slate-400 dark:text-slate-500"
        />
      </div>
    </div>
  )
}
