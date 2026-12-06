import type { WeatherConfig, WeatherData, WeatherWarning } from '../types/dashboard'

const HKO_BASE = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php'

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

interface HkoFndResponse {
  weatherForecast?: Array<{
    forecastMintemp?: { value: number }
    forecastMaxtemp?: { value: number }
  }>
}

interface HkoWarnItem {
  name?: string
  code?: string
  type?: string
  actionCode?: string
  issueTime?: string
}

export async function fetchHkoWeather(
  config: WeatherConfig,
  signal?: AbortSignal,
): Promise<WeatherData> {
  const [rhrRes, fndRes, warnRes] = await Promise.allSettled([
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
  ])

  let temperature: number | null = null
  let station = config.station
  let iconCode: number | null = null
  let humidity: number | null = null
  let updateTime: string | null = null

  if (rhrRes.status === 'fulfilled') {
    const rhr = rhrRes.value
    const temps = rhr.temperature?.data ?? []
    const matched =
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
  if (fndRes.status === 'fulfilled') {
    const today = fndRes.value.weatherForecast?.[0]
    minTemp = today?.forecastMintemp?.value ?? null
    maxTemp = today?.forecastMaxtemp?.value ?? null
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

  return {
    temperature,
    station,
    minTemp,
    maxTemp,
    iconCode,
    humidity,
    warnings,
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
