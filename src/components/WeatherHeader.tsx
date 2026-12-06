import {
  AlertTriangle,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  MapPin,
  Moon,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react'
import { getHkoIconDescription } from '../services/weatherApi'
import type { WeatherData } from '../types/dashboard'
import { formatHongKongDate } from '../utils/time'

interface WeatherHeaderProps {
  weather: WeatherData | null
  weatherLoading: boolean
  isDark: boolean
  onToggleTheme: () => void
}

function WeatherGlyph({ iconCode }: { iconCode: number | null }) {
  const cls = 'h-7 w-7 shrink-0'
  if (iconCode === null) {
    return <Thermometer className={`${cls} text-slate-400`} />
  }
  if ([50, 90, 91].includes(iconCode)) {
    return <Sun className={`${cls} text-amber-500`} />
  }
  if ([51, 52].includes(iconCode)) {
    return <CloudSun className={`${cls} text-amber-500`} />
  }
  if ([53, 54, 62].includes(iconCode)) {
    return <CloudDrizzle className={`${cls} text-sky-500`} />
  }
  if ([63, 64].includes(iconCode)) {
    return <CloudRain className={`${cls} text-sky-600 dark:text-sky-400`} />
  }
  if (iconCode === 65) {
    return <CloudLightning className={`${cls} text-amber-500`} />
  }
  if ([70, 71, 72, 73, 74, 75, 77].includes(iconCode)) {
    return <Moon className={`${cls} text-sky-500 dark:text-sky-300`} />
  }
  if ([80].includes(iconCode)) {
    return <Wind className={`${cls} text-teal-500`} />
  }
  if ([83, 84, 85].includes(iconCode)) {
    return <CloudFog className={`${cls} text-slate-400`} />
  }
  return <Cloud className={`${cls} text-slate-500 dark:text-slate-300`} />
}

export function WeatherHeader({
  weather,
  weatherLoading,
  isDark,
  onToggleTheme,
}: WeatherHeaderProps) {
  const { dateText, weekdayText } = formatHongKongDate()
  const conditionText = weather ? getHkoIconDescription(weather.iconCode) : null

  return (
    <header className="pt-4 pb-3">
      <div className="surface-card rounded-2xl px-4 py-3.5">
        <div className="flex items-start justify-between gap-3">
          {/* Date & Weekday */}
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-50">
                {dateText}
              </h1>
              <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                {weekdayText}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              {weather ? (
                <>
                  <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
                    <MapPin className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    {weather.station}
                  </span>
                  {conditionText && <span>{conditionText}</span>}
                  {weather.minTemp !== null && weather.maxTemp !== null && (
                    <span className="font-tabular">
                      {weather.minTemp}° / {weather.maxTemp}°
                    </span>
                  )}
                </>
              ) : weatherLoading ? (
                <span className="inline-block h-3.5 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
              ) : (
                <span>暫無法取得天文台資料</span>
              )}
            </div>
          </div>

          {/* Temperature + Theme Toggle */}
          <div className="flex shrink-0 items-center gap-3">
            <div className="flex items-center gap-2">
              {weatherLoading && !weather ? (
                <div className="h-9 w-16 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
              ) : (
                <>
                  <WeatherGlyph iconCode={weather?.iconCode ?? null} />
                  <span className="font-tabular text-[30px] leading-none font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {weather?.temperature !== null && weather?.temperature !== undefined
                      ? `${weather.temperature}°`
                      : '--°'}
                  </span>
                </>
              )}
            </div>

            <button
              id="theme-toggle-btn"
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? '切換至淺色模式' : '切換至深色模式'}
              title={isDark ? '切換至淺色模式' : '切換至深色模式'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition hover:bg-slate-200 active:scale-95 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {isDark ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Active HKO Weather Warnings */}
        {weather && weather.warnings.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            {weather.warnings.map((warn) => (
              <span
                key={warn.code}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {warn.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </header>
  )
}
