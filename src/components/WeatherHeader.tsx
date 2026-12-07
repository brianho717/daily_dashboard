import { useEffect, useState } from 'react'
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
  Droplets,
  LocateFixed,
  MapPin,
  Moon,
  Settings,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react'
import { getHkoIconDescription } from '../services/weatherApi'
import type { AirQualityTone, TabId, UserLocationInfo, WeatherData } from '../types/dashboard'
import { getHongKongHolidayInfo, getLunarAndSolarTermInfo } from '../utils/calendar'
import {
  formatHongKongDate,
  formatTimeWithSeconds,
  getAppModeInfo,
  getHongKongDateParts,
} from '../utils/time'

interface WeatherHeaderProps {
  weather: WeatherData | null
  weatherLoading: boolean
  userLocation: UserLocationInfo
  onRetryLocate: () => void
  isDark: boolean
  onToggleTheme: () => void
  onOpenSettings: () => void
  scheduledTab: TabId
  isOnLeave: boolean
}

function WeatherGlyph({
  iconCode,
  size = 'lg',
}: {
  iconCode: number | null
  size?: 'sm' | 'lg'
}) {
  const cls = size === 'sm' ? 'h-4.5 w-4.5 shrink-0' : 'h-8 w-8 shrink-0 drop-shadow-xs'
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

function getAtmosphereClasses(iconCode: number | null, hour: number): {
  cardBg: string
  glowBg: string
} {
  const isNight =
    hour >= 19 || hour < 6 || (iconCode !== null && [70, 71, 72, 73, 74, 75, 77].includes(iconCode))
  const isRain = iconCode !== null && [53, 54, 62, 63, 64, 65].includes(iconCode)
  const isSunny = iconCode !== null && [50, 51, 52, 90, 91].includes(iconCode)

  if (isRain) {
    return {
      cardBg:
        'bg-gradient-to-br from-[#f5f9fe] via-[#eef4fb] to-[#e6effa] dark:from-[#121c2c] dark:via-[#121a27] dark:to-[#0f1623]',
      glowBg: 'bg-sky-400/20 dark:bg-sky-400/12',
    }
  }
  if (isNight) {
    return {
      cardBg:
        'bg-gradient-to-br from-[#f8fafe] via-[#f2f6fc] to-[#ebf1f9] dark:from-[#10192b] dark:via-[#121928] dark:to-[#0e1522]',
      glowBg: 'bg-sky-300/20 dark:bg-cyan-400/10',
    }
  }
  if (isSunny) {
    return {
      cardBg:
        'bg-gradient-to-br from-[#fffdf7] via-[#f8fbff] to-[#eef6ff] dark:from-[#171f2e] dark:via-[#141b29] dark:to-[#111827]',
      glowBg: 'bg-amber-300/25 dark:bg-amber-400/10',
    }
  }
  return {
    cardBg:
      'bg-gradient-to-br from-[#ffffff] via-[#f7f9fc] to-[#eff4fa] dark:from-[#151d2b] dark:via-[#131a26] dark:to-[#111722]',
    glowBg: 'bg-sky-300/18 dark:bg-sky-400/10',
  }
}

function getAqiToneClasses(tone: AirQualityTone): string {
  switch (tone) {
    case 'good':
      return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/20'
    case 'moderate':
      return 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/20'
    case 'sensitive':
      return 'bg-orange-50 text-orange-800 ring-1 ring-orange-200/70 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-400/20'
    default:
      return 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/20'
  }
}

export function WeatherHeader({
  weather,
  weatherLoading,
  userLocation,
  onRetryLocate,
  isDark,
  onToggleTheme,
  onOpenSettings,
  scheduledTab,
  isOnLeave,
}: WeatherHeaderProps) {
  const [now, setNow] = useState(() => new Date())
  const [forecastExpanded, setForecastExpanded] = useState(false)
  const [holidayExpanded, setHolidayExpanded] = useState(false)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const { hour } = getHongKongDateParts(now)
  const { dateText, weekdayText } = formatHongKongDate(now)
  const liveClockText = formatTimeWithSeconds(now)
  const [clockHm, clockSec] = [liveClockText.slice(0, 5), liveClockText.slice(5)]
  const lunarInfo = getLunarAndSolarTermInfo(now)
  const holidayInfo = getHongKongHolidayInfo(now, 3)
  const conditionText = weather ? getHkoIconDescription(weather.iconCode) : null
  const atmosphere = getAtmosphereClasses(weather?.iconCode ?? null, hour)
  const modeInfo = getAppModeInfo(scheduledTab, isOnLeave)

  const modeBadgeClasses =
    modeInfo.key === 'leave'
      ? 'bg-amber-100/90 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-400/25'
      : modeInfo.key === 'work'
        ? 'bg-sky-100/90 text-sky-800 ring-1 ring-sky-200/80 dark:bg-sky-500/20 dark:text-sky-300 dark:ring-sky-400/25'
        : modeInfo.key === 'home'
          ? 'bg-indigo-100/90 text-indigo-800 ring-1 ring-indigo-200/80 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-400/25'
          : 'bg-emerald-100/80 text-emerald-800 ring-1 ring-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-400/25'

  const modeDotClasses =
    modeInfo.key === 'leave'
      ? 'bg-amber-500 dark:bg-amber-400'
      : modeInfo.key === 'work'
        ? 'bg-sky-500 dark:bg-sky-400'
        : modeInfo.key === 'home'
          ? 'bg-indigo-500 dark:bg-indigo-400'
          : 'bg-emerald-500 dark:bg-emerald-400'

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
      {/* Top App Bar: App Title (出行助手) + Current Mode Badge + Settings & Theme Icons */}
      <div className="flex items-center justify-between gap-2 pb-0.5">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src="./icon.svg"
            alt=""
            aria-hidden="true"
            className="h-6 w-6 shrink-0"
          />
          <h1 className="truncate text-[19px] font-extrabold tracking-tight text-slate-900 dark:text-white">
            出行助手
          </h1>
          <button
            id="current-mode-badge"
            type="button"
            onClick={onOpenSettings}
            title="點擊切換或設定模式"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold transition active:scale-95 ${modeBadgeClasses}`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${modeDotClasses}`}
            />
            {modeInfo.label}
          </button>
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

      {/* Main Today Overview Card with Subtle Dynamic Weather Atmosphere */}
      <div
        className={`relative overflow-hidden rounded-2xl border border-slate-200/80 px-4 py-4 shadow-sm ring-1 ring-inset ring-white/70 transition-colors dark:border-white/[0.08] dark:shadow-lg dark:shadow-black/25 dark:ring-white/[0.05] ${atmosphere.cardBg}`}
      >
        {/* Subtle Ambient Glow */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full blur-2xl ${atmosphere.glowBg}`}
        />

        {/* Hero Row: Live 24h Clock (left) & Live Weather (right) */}
        <div className="relative flex items-start justify-between gap-3">
          {/* Left: Big Clock + Date & Weekday */}
          <div className="min-w-0">
            <div
              id="live-clock"
              aria-label={`香港時間 ${liveClockText}`}
              className="font-tabular flex items-baseline leading-none tracking-tight"
            >
              <span className="text-[36px] font-extrabold text-slate-900 dark:text-white">
                {clockHm}
              </span>
              <span className="ml-0.5 text-[18px] font-semibold text-slate-400 dark:text-slate-400">
                {clockSec}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
              <h2 className="text-[14px] font-bold tracking-tight text-slate-800 dark:text-slate-100">
                {dateText}
              </h2>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {weekdayText}
              </span>
            </div>
          </div>

          {/* Right: Big Temperature + Weather Icon + Station & Condition */}
          <div className="flex shrink-0 flex-col items-end">
            <div className="flex items-center gap-2">
              {weatherLoading && !weather ? (
                <div className="h-9 w-20 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
              ) : (
                <>
                  <WeatherGlyph iconCode={weather?.iconCode ?? null} />
                  <span className="font-tabular text-[36px] leading-none font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {weather?.temperature !== null && weather?.temperature !== undefined
                      ? `${weather.temperature}°`
                      : '--°'}
                  </span>
                </>
              )}
            </div>

            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              {weather ? (
                <>
                  <span className="inline-flex items-center gap-0.5 font-semibold">
                    <MapPin className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    {weather.station}
                  </span>
                  {conditionText && (
                    <span className="text-slate-500 dark:text-slate-400">
                      · {conditionText}
                    </span>
                  )}
                </>
              ) : weatherLoading ? (
                <span className="inline-block h-3.5 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
              ) : (
                <span className="text-slate-400">天文台離線</span>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Tag Row: Lunar + Solar Term + Weather Metrics (Min/Max, Humidity, AQI) */}
        <div className="relative mt-3 space-y-2 border-t border-slate-200/60 pt-2.5 dark:border-white/[0.07]">
          <div className="font-kai flex flex-wrap items-center gap-1.5 text-[13px] text-slate-700 dark:text-slate-200">
            {lunarInfo.lunarDateText && <span>{lunarInfo.lunarDateText}</span>}
            <span
              className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${
                lunarInfo.todayTerm
                  ? 'bg-amber-100/90 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                  : 'bg-white/75 text-slate-700 ring-1 ring-slate-200/70 dark:bg-white/[0.06] dark:text-slate-200 dark:ring-white/[0.08]'
              }`}
            >
              {solarTermBadge}
            </span>
          </div>

          {weather &&
            (weather.minTemp !== null ||
              weather.humidity !== null ||
              weather.airQuality !== null) && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {weather.minTemp !== null && weather.maxTemp !== null && (
                  <span className="font-tabular inline-flex items-center rounded-lg bg-white/75 px-2 py-0.5 font-semibold text-slate-600 ring-1 ring-slate-200/70 dark:bg-white/[0.06] dark:text-slate-300 dark:ring-white/[0.08]">
                    {weather.minTemp}° / {weather.maxTemp}°
                  </span>
                )}

                {weather.humidity !== null && (
                  <span
                    id="weather-humidity"
                    className="font-tabular inline-flex items-center gap-1 rounded-lg bg-white/75 px-2 py-0.5 font-semibold text-slate-600 ring-1 ring-slate-200/70 dark:bg-white/[0.06] dark:text-slate-300 dark:ring-white/[0.08]"
                  >
                    <Droplets className="h-3 w-3 text-sky-500 dark:text-sky-400" />
                    濕度 {weather.humidity}%
                  </span>
                )}

                {weather.airQuality && (
                  <span
                    id="weather-aqi"
                    title={
                      weather.airQuality.pm25 !== null
                        ? `PM2.5: ${weather.airQuality.pm25} μg/m³`
                        : undefined
                    }
                    className={`font-tabular inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-semibold ${getAqiToneClasses(
                      weather.airQuality.tone,
                    )}`}
                  >
                    <Wind className="h-3 w-3 shrink-0" />
                    AQI {weather.airQuality.aqi} {weather.airQuality.levelLabel}
                  </span>
                )}
              </div>
            )}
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
