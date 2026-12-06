import { useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  LocateFixed,
  MapPin,
  Moon,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react'
import { getHkoIconDescription } from '../services/weatherApi'
import type { UserLocationInfo, WeatherData } from '../types/dashboard'
import { getHongKongHolidayInfo, getLunarAndSolarTermInfo } from '../utils/calendar'
import { formatHongKongDate } from '../utils/time'

interface WeatherHeaderProps {
  weather: WeatherData | null
  weatherLoading: boolean
  userLocation: UserLocationInfo
  onRetryLocate: () => void
  isDark: boolean
  onToggleTheme: () => void
}

function WeatherGlyph({
  iconCode,
  size = 'lg',
}: {
  iconCode: number | null
  size?: 'sm' | 'lg'
}) {
  const cls = size === 'sm' ? 'h-4.5 w-4.5 shrink-0' : 'h-7 w-7 shrink-0'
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
  userLocation,
  onRetryLocate,
  isDark,
  onToggleTheme,
}: WeatherHeaderProps) {
  const [now] = useState(() => new Date())
  const { dateText, weekdayText } = formatHongKongDate(now)
  const lunarInfo = getLunarAndSolarTermInfo(now)
  const holidayInfo = getHongKongHolidayInfo(now)
  const conditionText = weather ? getHkoIconDescription(weather.iconCode) : null

  const solarTermBadge = lunarInfo.todayTerm
    ? `今日${lunarInfo.todayTerm}`
    : lunarInfo.nextTerm.daysUntil === 1
      ? `明日${lunarInfo.nextTerm.name}`
      : lunarInfo.currentTerm

  const locationStatusText =
    userLocation.status === 'locating'
      ? '正在取得現時位置…'
      : userLocation.status === 'located'
        ? userLocation.isOutsideHk
          ? `現時位置：香港以外（最近：${userLocation.region}）`
          : `現時位置：${userLocation.region} · ${userLocation.district}`
        : userLocation.status === 'denied'
          ? '未允許定位權限'
          : '未能取得定位'

  return (
    <header className="pt-4 pb-3">
      <div className="surface-card rounded-2xl px-4 py-3.5">
        <div className="flex items-start justify-between gap-3">
          {/* Date, Weekday & Chinese Lunar / Solar Term */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-50">
                {dateText}
              </h1>
              <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                {weekdayText}
              </span>
            </div>

            {/* Lunar Date & 24 Solar Term */}
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {lunarInfo.lunarDateText && <span>{lunarInfo.lunarDateText}</span>}
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                  lunarInfo.todayTerm
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {solarTermBadge}
              </span>
            </div>

            {/* Weather Station & Min/Max */}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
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

        {/* Next 3 Days Weather & Temperature Forecast */}
        {weather && weather.forecast3Days.length > 0 && (
          <div
            id="weather-forecast-3days"
            className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800/90"
          >
            {weather.forecast3Days.map((day) => (
              <div
                key={day.dateLabel}
                className="flex flex-col items-center rounded-xl bg-slate-50/90 px-2 py-1.5 text-center dark:bg-slate-800/50"
              >
                <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <span>{day.weekday}</span>
                  <span className="font-tabular text-[10px] text-slate-400 dark:text-slate-500">
                    {day.dateLabel}
                  </span>
                </div>
                <div className="my-1 flex items-center gap-1">
                  <WeatherGlyph iconCode={day.iconCode} size="sm" />
                  {day.psr && day.psr !== '低' && (
                    <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                      雨:{day.psr}
                    </span>
                  )}
                </div>
                <span className="font-tabular text-xs font-bold text-slate-800 dark:text-slate-100">
                  {day.minTemp !== null && day.maxTemp !== null
                    ? `${day.minTemp}°–${day.maxTemp}°`
                    : '--°'}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Hong Kong Public Holiday Countdown Strip (next 2 holidays) */}
        {(holidayInfo.todayHoliday || holidayInfo.nextHolidays.length > 0) && (
          <div
            id="holiday-countdown-strip"
            className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2 text-xs dark:border-slate-800/90"
          >
            {holidayInfo.todayHoliday && (
              <div className="flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  今日公眾假期：{holidayInfo.todayHoliday.name}
                </span>
              </div>
            )}

            {holidayInfo.nextHolidays.map((h, idx) => (
              <div
                key={h.date}
                className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <CalendarDays
                    className={`h-3.5 w-3.5 shrink-0 ${
                      idx === 0
                        ? 'text-rose-500 dark:text-rose-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span className="truncate">
                    <strong className="font-semibold text-slate-800 dark:text-slate-100">
                      {h.name}
                    </strong>
                    <span className="font-tabular ml-1 text-slate-400 dark:text-slate-500">
                      ({h.month}月{h.day}日)
                    </span>
                  </span>
                </div>

                <span
                  className={`font-tabular shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                    idx === 0
                      ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {h.daysUntil === 1 ? '明日放假' : `還有 ${h.daysUntil} 日`}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* User Geolocation Status Strip */}
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs dark:border-slate-800/90">
          <div className="flex min-w-0 items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <LocateFixed
              className={`h-3.5 w-3.5 shrink-0 ${
                userLocation.status === 'located'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : userLocation.status === 'locating'
                    ? 'animate-pulse text-sky-500'
                    : 'text-slate-400 dark:text-slate-500'
              }`}
            />
            <span id="user-location-status" className="truncate font-medium">
              {locationStatusText}
            </span>
          </div>

          <button
            id="relocate-btn"
            type="button"
            onClick={onRetryLocate}
            disabled={userLocation.status === 'locating'}
            className="shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-semibold text-sky-600 transition hover:bg-sky-50 active:scale-95 disabled:opacity-50 dark:text-sky-400 dark:hover:bg-sky-500/10"
          >
            {userLocation.status === 'locating' ? '定位中' : '重新定位'}
          </button>
        </div>

        {/* Active HKO Weather Warnings */}
        {weather && weather.warnings.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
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
