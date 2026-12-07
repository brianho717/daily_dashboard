import { useState } from 'react'
import {
  AlertTriangle,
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
  ShieldCheck,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react'
import { getHkoIconDescription } from '../services/weatherApi'
import type { AirQualityTone, UserLocationInfo, WeatherData } from '../types/dashboard'
import { getHongKongDateParts } from '../utils/time'

interface WeatherHeaderProps {
  weather: WeatherData | null
  weatherLoading: boolean
  userLocation: UserLocationInfo
  onRetryLocate: () => void
}

function WeatherGlyph({
  iconCode,
  size = 'lg',
}: {
  iconCode: number | null
  size?: 'sm' | 'lg'
}) {
  const cls = size === 'sm' ? 'h-4.5 w-4.5 shrink-0' : 'h-10 w-10 shrink-0 drop-shadow-xs'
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
        'bg-gradient-to-br from-sky-50 via-white to-slate-100/90 dark:from-[#121e2e] dark:via-[#141a24] dark:to-[#101620]',
      glowBg: 'bg-sky-400/20 dark:bg-sky-500/15',
    }
  }
  if (isNight) {
    return {
      cardBg:
        'bg-gradient-to-br from-indigo-50/75 via-white to-slate-100/80 dark:from-[#161b2c] dark:via-[#131822] dark:to-[#0f141d]',
      glowBg: 'bg-indigo-400/20 dark:bg-indigo-500/15',
    }
  }
  if (isSunny) {
    return {
      cardBg:
        'bg-gradient-to-br from-amber-50/85 via-white to-sky-50/60 dark:from-[#211c16] dark:via-[#161922] dark:to-[#111824]',
      glowBg: 'bg-amber-400/20 dark:bg-amber-400/12',
    }
  }
  return {
    cardBg:
      'bg-gradient-to-br from-slate-50 via-white to-sky-50/40 dark:from-[#161b24] dark:via-[#141923] dark:to-[#111620]',
    glowBg: 'bg-sky-300/15 dark:bg-sky-400/10',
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
}: WeatherHeaderProps) {
  const [mountDate] = useState(() => new Date())

  const { hour } = getHongKongDateParts(mountDate)
  const conditionText = weather ? getHkoIconDescription(weather.iconCode) : null
  const atmosphere = getAtmosphereClasses(weather?.iconCode ?? null, hour)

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

  return (
    <section aria-label="今日天氣與概覽" className="space-y-3 pt-1 pb-2">
      {/* Section Heading: 今日天氣與概覽 + GPS Status */}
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

      {/* Main Today Weather Card with Dynamic Atmosphere */}
      <div
        className={`relative overflow-hidden rounded-2xl border border-slate-200/80 px-4 py-4 shadow-sm ring-1 ring-inset ring-white/70 transition-colors dark:border-white/[0.08] dark:shadow-lg dark:shadow-black/25 dark:ring-white/[0.05] ${atmosphere.cardBg}`}
      >
        {/* Subtle Ambient Glow */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full blur-2xl ${atmosphere.glowBg}`}
        />

        {/* Hero Row: Live Temperature + Icon + Station & Condition */}
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {weatherLoading && !weather ? (
              <div className="h-11 w-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" />
            ) : (
              <>
                <WeatherGlyph iconCode={weather?.iconCode ?? null} />
                <div>
                  <div className="font-tabular text-[40px] leading-none font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {weather?.temperature !== null && weather?.temperature !== undefined
                      ? `${weather.temperature}°`
                      : '--°'}
                  </div>
                  {conditionText && (
                    <div className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {conditionText}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
            {weather ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2.5 py-1 font-semibold text-slate-700 ring-1 ring-slate-200/70 dark:bg-white/[0.06] dark:text-slate-200 dark:ring-white/[0.08]">
                <MapPin className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                {weather.station}
              </span>
            ) : weatherLoading ? (
              <span className="inline-block h-6 w-16 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
            ) : (
              <span className="text-slate-400">天文台離線</span>
            )}
            {weather && weather.minTemp !== null && weather.maxTemp !== null && (
              <span className="font-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                今日 {weather.minTemp}° / {weather.maxTemp}°
              </span>
            )}
          </div>
        </div>

        {/* Metrics Row: Humidity & AQI */}
        {weather && (weather.humidity !== null || weather.airQuality !== null) && (
          <div className="relative mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200/60 pt-2.5 text-xs dark:border-white/[0.07]">
            {weather.humidity !== null && (
              <span
                id="weather-humidity"
                className="font-tabular inline-flex items-center gap-1 rounded-lg bg-white/75 px-2.5 py-1 font-semibold text-slate-600 ring-1 ring-slate-200/70 dark:bg-white/[0.06] dark:text-slate-300 dark:ring-white/[0.08]"
              >
                <Droplets className="h-3.5 w-3.5 text-sky-500 dark:text-sky-400" />
                相對濕度 {weather.humidity}%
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
                className={`font-tabular inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${getAqiToneClasses(
                  weather.airQuality.tone,
                )}`}
              >
                <Wind className="h-3.5 w-3.5 shrink-0" />
                AQI {weather.airQuality.aqi} {weather.airQuality.levelLabel}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Active HKO Weather Warnings Card (always displayed) */}
      <div
        id="weather-warnings-card"
        className="surface-card rounded-2xl px-3.5 py-3"
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            生效中天氣警告
          </span>
          {weather && weather.warnings.length > 0 && (
            <span className="font-tabular rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              {weather.warnings.length} 項生效
            </span>
          )}
        </div>

        {weatherLoading && !weather ? (
          <div className="h-6 w-40 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
        ) : weather && weather.warnings.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {weather.warnings.map((warn) => (
              <span
                key={warn.code}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/20"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {warn.name}
              </span>
            ))}
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>沒有生效中的警告</span>
          </div>
        )}
      </div>

      {/* 7-Day HKO Weather Forecast Card */}
      {weather && weather.forecast7Days.length > 0 && (
        <div
          id="weather-forecast-7days"
          className="surface-card overflow-hidden rounded-2xl"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5 dark:border-slate-800/90">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              未來七天天氣預測
            </span>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              香港天文台
            </span>
          </div>
          <div className="divide-y divide-slate-100 px-3.5 dark:divide-slate-800/80">
            {weather.forecast7Days.map((day) => (
              <div
                key={day.dateLabel}
                className="flex items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="flex w-20 shrink-0 items-baseline gap-1.5">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {day.weekday}
                  </span>
                  <span className="font-tabular text-slate-400 dark:text-slate-500">
                    {day.dateLabel}
                  </span>
                </div>

                <div className="flex flex-1 items-center justify-center gap-1.5">
                  <WeatherGlyph iconCode={day.iconCode} size="sm" />
                  {day.psr && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${
                        day.psr === '低'
                          ? 'text-slate-400 dark:text-slate-500'
                          : 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400'
                      }`}
                    >
                      雨：{day.psr}
                    </span>
                  )}
                </div>

                <span className="font-tabular w-20 shrink-0 text-right font-bold text-slate-800 dark:text-slate-100">
                  {day.minTemp !== null && day.maxTemp !== null
                    ? `${day.minTemp}° – ${day.maxTemp}°`
                    : '--°'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
