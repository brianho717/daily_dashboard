import { useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  LocateFixed,
  MapPin,
  Moon,
  Settings,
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
  onOpenSettings: () => void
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
  onOpenSettings,
}: WeatherHeaderProps) {
  const [now] = useState(() => new Date())
  const [forecastExpanded, setForecastExpanded] = useState(false)
  const [holidayExpanded, setHolidayExpanded] = useState(false)

  const { dateText, weekdayText } = formatHongKongDate(now)
  const lunarInfo = getLunarAndSolarTermInfo(now)
  const holidayInfo = getHongKongHolidayInfo(now, 3)
  const conditionText = weather ? getHkoIconDescription(weather.iconCode) : null

  const solarTermBadge = lunarInfo.todayTerm
    ? `今日節氣：${lunarInfo.todayTerm}`
    : lunarInfo.nextTerm.daysUntil === 1
      ? `今日節氣：${lunarInfo.currentTerm}（明日${lunarInfo.nextTerm.name}）`
      : `今日節氣：${lunarInfo.currentTerm}`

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

  const firstHoliday = holidayInfo.nextHolidays[0] ?? null

  return (
    <header className="pt-3 pb-2.5 space-y-2">
      {/* Top App Bar: App Title (出行助手) + Settings & Theme Icons */}
      <div className="flex items-center justify-between gap-2 pb-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="./icon.svg"
            alt=""
            aria-hidden="true"
            className="h-6 w-6 shrink-0"
          />
          <h1 className="truncate text-[19px] font-extrabold tracking-tight text-slate-900 dark:text-white">
            出行助手
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            id="settings-btn"
            type="button"
            onClick={onOpenSettings}
            aria-label="開啟設定"
            title="開啟設定"
            className="surface-card flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 transition hover:bg-slate-100 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            id="theme-toggle-btn"
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? '切換至淺色模式' : '切換至深色模式'}
            title={isDark ? '切換至淺色模式' : '切換至深色模式'}
            className="surface-card flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 transition hover:bg-slate-100 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Section Heading: 今日天氣與概覽 */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
          今日天氣與概覽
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
          <span id="user-location-status" className="max-w-[165px] truncate font-medium">
            {locationStatusText}
          </span>
          <button
            id="relocate-btn"
            type="button"
            onClick={onRetryLocate}
            disabled={userLocation.status === 'locating'}
            className="font-semibold text-sky-600 transition hover:underline disabled:opacity-50 dark:text-sky-400"
          >
            {userLocation.status === 'locating' ? '定位中' : '重定'}
          </button>
        </div>
      </div>

      {/* Main Today Overview Card */}
      <div className="surface-card rounded-2xl px-4 py-3.5">
        <div className="flex items-start justify-between gap-3">
          {/* Date, Weekday & Chinese Lunar / Solar Term */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h2 className="text-[20px] font-bold tracking-tight text-slate-900 dark:text-slate-50">
                {dateText}
              </h2>
              <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                {weekdayText}
              </span>
            </div>

            {/* Lunar Date & 24 Solar Term (中文正楷) */}
            <div className="font-kai mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-slate-600 dark:text-slate-300">
              {lunarInfo.lunarDateText && <span>{lunarInfo.lunarDateText}</span>}
              <span
                className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${
                  lunarInfo.todayTerm
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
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

          {/* Temperature */}
          <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
            {weatherLoading && !weather ? (
              <div className="h-9 w-16 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
            ) : (
              <>
                <WeatherGlyph iconCode={weather?.iconCode ?? null} />
                <span className="font-tabular text-[32px] leading-none font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {weather?.temperature !== null && weather?.temperature !== undefined
                    ? `${weather.temperature}°`
                    : '--°'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Active HKO Weather Warnings */}
        {weather && weather.warnings.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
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

      {/* Collapsible Secondary Strips: 未來三天 & 公眾假期 */}
      <div className="space-y-1.5">
        {/* Collapsible: 未來三天天氣 */}
        {weather && weather.forecast3Days.length > 0 && (
          <div className="surface-card overflow-hidden rounded-xl">
            <button
              id="toggle-forecast-btn"
              type="button"
              aria-expanded={forecastExpanded}
              onClick={() => setForecastExpanded((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 font-bold text-slate-700 dark:text-slate-200">
                  未來三天
                </span>
                <span className="font-tabular truncate text-slate-500 dark:text-slate-400">
                  {weather.forecast3Days
                    .map((d) =>
                      d.minTemp !== null && d.maxTemp !== null
                        ? `${d.weekday} ${d.minTemp}°–${d.maxTemp}°`
                        : d.weekday,
                    )
                    .join(' · ')}
                </span>
              </div>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
                  forecastExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {forecastExpanded && (
              <div
                id="weather-forecast-3days"
                className="grid grid-cols-3 gap-1.5 border-t border-slate-100 px-3 pt-2.5 pb-3 dark:border-slate-800/90"
              >
                {weather.forecast3Days.map((day) => (
                  <div
                    key={day.dateLabel}
                    className="flex flex-col items-center rounded-xl bg-slate-50/90 px-2 py-1.5 text-center dark:bg-slate-800/50"
                  >
                    <div className="flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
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
          </div>
        )}

        {/* Collapsible: 公眾假期倒數 (3 upcoming) */}
        {(holidayInfo.todayHoliday || holidayInfo.nextHolidays.length > 0) && (
          <div className="surface-card overflow-hidden rounded-xl">
            <button
              id="toggle-holiday-btn"
              type="button"
              aria-expanded={holidayExpanded}
              onClick={() => setHolidayExpanded((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex shrink-0 items-center gap-1 font-bold text-slate-700 dark:text-slate-200">
                  <CalendarDays className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
                  公眾假期
                </span>
                {holidayInfo.todayHoliday ? (
                  <span className="truncate font-semibold text-rose-600 dark:text-rose-400">
                    今日：{holidayInfo.todayHoliday.name}
                  </span>
                ) : (
                  firstHoliday && (
                    <span className="truncate text-slate-500 dark:text-slate-400">
                      {firstHoliday.name}（{firstHoliday.month}月{firstHoliday.day}日）
                    </span>
                  )
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {firstHoliday && (
                  <span className="font-tabular rounded-md bg-rose-50 px-1.5 py-0.5 text-xs font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                    {firstHoliday.daysUntil === 1
                      ? '明日放假'
                      : `還有 ${firstHoliday.daysUntil} 日`}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    holidayExpanded ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {holidayExpanded && (
              <div
                id="holiday-countdown-strip"
                className="space-y-1.5 border-t border-slate-100 px-3.5 pt-2 pb-2.5 text-xs dark:border-slate-800/90"
              >
                {holidayInfo.todayHoliday && (
                  <div className="font-semibold text-rose-600 dark:text-rose-400">
                    今日公眾假期：{holidayInfo.todayHoliday.name}
                  </div>
                )}

                {holidayInfo.nextHolidays.map((h, idx) => (
                  <div
                    key={h.date}
                    className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300"
                  >
                    <span className="truncate">
                      <strong className="font-semibold text-slate-800 dark:text-slate-100">
                        {h.name}
                      </strong>
                      <span className="font-tabular ml-1 text-slate-400 dark:text-slate-500">
                        ({h.month}月{h.day}日)
                      </span>
                    </span>

                    <span
                      className={`font-tabular shrink-0 rounded-lg px-2 py-0.5 text-xs font-bold ${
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
          </div>
        )}
      </div>
    </header>
  )
}
