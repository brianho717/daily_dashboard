import type {
  AirQualityData,
  AirQualityTone,
  ForecastDay,
  WeatherConfig,
  WeatherData,
  WeatherWarning,
} from '../types/dashboard'
import { getHkoStationCoords } from '../utils/location'
import { getHongKongDateParts } from '../utils/time'

const HKO_BASE = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php'
const OPEN_METEO_AQI_BASE = 'https://air-quality-api.open-meteo.com/v1/air-quality'

interface OpenMeteoAqiResponse {
  current?: {
    us_aqi?: number
    pm2_5?: number
  }
}

function classifyUsAqi(aqi: number): { label: string; tone: AirQualityTone } {
  if (aqi <= 50) return { label: '良好', tone: 'good' }
  if (aqi <= 100) return { label: '普通', tone: 'moderate' }
  if (aqi <= 150) return { label: '欠佳', tone: 'sensitive' }
  if (aqi <= 200) return { label: '不健康', tone: 'unhealthy' }
  return { label: '甚差', tone: 'very_unhealthy' }
}

interface HkoTempItem {
  place: string
  value: number
  unit: string
}

interface HkoRhrreadResponse {
  icon?: number[]
  temperature?: {
    data?: HkoTempItem[]
    recordTime?: string
  }
  humidity?: {
    data?: Array<{ value: number; place: string }>
  }
  updateTime?: string
}

interface HkoFndDay {
  forecastDate?: string
  week?: string
  ForecastIcon?: number
  PSR?: string
  forecastMintemp?: { value: number }
  forecastMaxtemp?: { value: number }
}

interface HkoFndResponse {
  weatherForecast?: HkoFndDay[]
}

interface HkoWarnItem {
  name?: string
  code?: string
  type?: string
  actionCode?: string
  issueTime?: string
}

function formatHkoForecastDate(yyyymmdd: string | undefined): string {
  if (!yyyymmdd || yyyymmdd.length !== 8) return ''
  const m = Number(yyyymmdd.slice(4, 6))
  const d = Number(yyyymmdd.slice(6, 8))
  return `${m}/${d}`
}

function shortenWeekday(week: string | undefined): string {
  if (!week) return ''
  return week.replace(/^星期/, '週')
}

const WEATHER_CACHE_KEY = 'daily_dashboard_weather_cache_v3'
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000

interface CachedWeatherEnvelope {
  savedAt: number
  data: WeatherData
}

export function loadCachedWeather(): WeatherData | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedWeatherEnvelope
    if (!parsed?.data || typeof parsed.savedAt !== 'number') return null
    if (Date.now() - parsed.savedAt > WEATHER_CACHE_TTL_MS) return null
    if (!Array.isArray(parsed.data.forecast7Days)) return null
    return parsed.data
  } catch {
    return null
  }
}

export function saveCachedWeather(data: WeatherData): void {
  try {
    const payload: CachedWeatherEnvelope = {
      savedAt: Date.now(),
      data,
    }
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(payload))
  } catch {
    // ignore quota errors
  }
}

export async function fetchHkoWeather(
  config: WeatherConfig,
  signal?: AbortSignal,
  preferredStation?: string | null,
  coords?: { lat: number; lng: number } | null,
): Promise<WeatherData> {
  const targetStation = preferredStation || config.station
  const aqiCoords = coords ?? getHkoStationCoords(targetStation)

  const [rhrRes, fndRes, warnRes, aqiRes] = await Promise.allSettled([
    fetch(`${HKO_BASE}?dataType=rhrread&lang=tc`, { signal }).then((r) => {
      if (!r.ok) throw new Error(`HKO rhrread HTTP ${r.status}`)
      return r.json() as Promise<HkoRhrreadResponse>
    }),
    fetch(`${HKO_BASE}?dataType=fnd&lang=tc`, { signal }).then((r) => {
      if (!r.ok) throw new Error(`HKO fnd HTTP ${r.status}`)
      return r.json() as Promise<HkoFndResponse>
    }),
    fetch(`${HKO_BASE}?dataType=warnsum&lang=tc`, { signal }).then((r) => {
      if (!r.ok) throw new Error(`HKO warnsum HTTP ${r.status}`)
      return r.json() as Promise<Record<string, HkoWarnItem>>
    }),
    fetch(
      `${OPEN_METEO_AQI_BASE}?latitude=${aqiCoords.lat}&longitude=${aqiCoords.lng}&current=us_aqi,pm2_5`,
      { signal },
    ).then((r) => {
      if (!r.ok) throw new Error(`AQI HTTP ${r.status}`)
      return r.json() as Promise<OpenMeteoAqiResponse>
    }),
  ])

  let temperature: number | null = null
  let station = targetStation
  let iconCode: number | null = null
  let humidity: number | null = null
  let updateTime: string | null = null

  if (rhrRes.status === 'fulfilled') {
    const rhr = rhrRes.value
    const temps = rhr.temperature?.data ?? []
    const matched =
      temps.find((t) => t.place === targetStation) ??
      temps.find((t) => t.place === config.station) ??
      temps.find((t) => t.place === config.fallbackStation) ??
      temps[0]

    if (matched) {
      temperature = matched.value
      station = matched.place
    }
    iconCode = rhr.icon?.[0] ?? null
    humidity = rhr.humidity?.data?.[0]?.value ?? null
    updateTime = rhr.updateTime ?? rhr.temperature?.recordTime ?? null
  }

  let minTemp: number | null = null
  let maxTemp: number | null = null
  const forecast7Days: ForecastDay[] = []

  if (fndRes.status === 'fulfilled') {
    const list = fndRes.value.weatherForecast ?? []
    const { year, month, day } = getHongKongDateParts()
    const todayYmd = `${year}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`

    const todayEntry = list.find((d) => d.forecastDate === todayYmd) ?? list[0]
    minTemp = todayEntry?.forecastMintemp?.value ?? null
    maxTemp = todayEntry?.forecastMaxtemp?.value ?? null

    const upcoming = list.filter((d) => (d.forecastDate ?? '') > todayYmd)
    const sevenDays = (upcoming.length >= 7 ? upcoming : list.slice(1)).slice(0, 7)

    for (const d of sevenDays) {
      forecast7Days.push({
        dateLabel: formatHkoForecastDate(d.forecastDate),
        weekday: shortenWeekday(d.week),
        iconCode: d.ForecastIcon ?? null,
        minTemp: d.forecastMintemp?.value ?? null,
        maxTemp: d.forecastMaxtemp?.value ?? null,
        psr: d.PSR ?? null,
      })
    }
  }

  const warnings: WeatherWarning[] = []
  if (warnRes.status === 'fulfilled' && warnRes.value && typeof warnRes.value === 'object') {
    for (const [key, item] of Object.entries(warnRes.value)) {
      if (!item || item.actionCode === 'CANCEL') continue
      const label = item.type ? `${item.name}（${item.type}）` : item.name
      if (label) {
        warnings.push({
          code: item.code ?? key,
          name: label,
          type: item.type,
          issueTime: item.issueTime,
        })
      }
    }
  }

  let airQuality: AirQualityData | null = null
  if (aqiRes.status === 'fulfilled') {
    const rawAqi = aqiRes.value.current?.us_aqi
    if (typeof rawAqi === 'number' && Number.isFinite(rawAqi)) {
      const aqi = Math.round(rawAqi)
      const { label, tone } = classifyUsAqi(aqi)
      const rawPm25 = aqiRes.value.current?.pm2_5
      airQuality = {
        aqi,
        pm25: typeof rawPm25 === 'number' && Number.isFinite(rawPm25) ? rawPm25 : null,
        levelLabel: label,
        tone,
      }
    }
  }

  return {
    temperature,
    station,
    minTemp,
    maxTemp,
    iconCode,
    humidity,
    airQuality,
    warnings,
    forecast7Days,
    updateTime,
  }
}

export function getHkoIconDescription(iconCode: number | null): string {
  if (iconCode === null) return '天氣'
  const map: Record<number, string> = {
    50: '陽光充沛',
    51: '間有陽光',
    52: '短暫陽光',
    53: '間有陽光幾陣驟雨',
    54: '短暫陽光有驟雨',
    60: '多雲',
    61: '密雲',
    62: '微雨',
    63: '雨',
    64: '大雨',
    65: '雷暴',
    70: '天色良好',
    71: '天色良好',
    72: '天色良好',
    73: '天色良好',
    74: '天色良好',
    75: '天色良好',
    76: '大致多雲',
    77: '天色大致良好',
    80: '大風',
    81: '乾燥',
    82: '潮濕',
    83: '霧',
    84: '薄霧',
    85: '煙霞',
    90: '熱',
    91: '暖',
    92: '涼',
    93: '冷',
  }
  return map[iconCode] ?? '天氣'
}
