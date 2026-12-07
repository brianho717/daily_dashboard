import type {
  DepartureRegion,
  LocationConfig,
  NearbySuggestion,
} from '../types/dashboard'

export const DEPARTURE_REGIONS: DepartureRegion[] = [
  '香港島',
  '九龍',
  '新界',
  '大嶼山',
]

interface HkLandmark {
  name: string
  region: DepartureRegion
  lat: number
  lng: number
}

// Reference centers across Hong Kong for instant offline region/district classification
const HK_LANDMARKS: HkLandmark[] = [
  // 香港島
  { name: '中環／金鐘', region: '香港島', lat: 22.2797, lng: 114.1627 },
  { name: '灣仔／銅鑼灣', region: '香港島', lat: 22.279, lng: 114.182 },
  { name: '北角／鰂魚涌', region: '香港島', lat: 22.2908, lng: 114.2024 },
  { name: '太古／柴灣', region: '香港島', lat: 22.2745, lng: 114.231 },
  { name: '香港仔／南區', region: '香港島', lat: 22.2478, lng: 114.1558 },
  { name: '西環／堅尼地城', region: '香港島', lat: 22.2832, lng: 114.1292 },

  // 九龍
  { name: '尖沙咀', region: '九龍', lat: 22.298, lng: 114.1722 },
  { name: '旺角／油麻地', region: '九龍', lat: 22.317, lng: 114.1695 },
  { name: '深水埗／荔枝角', region: '九龍', lat: 22.3358, lng: 114.1538 },
  { name: '紅磡／土瓜灣', region: '九龍', lat: 22.3095, lng: 114.1872 },
  { name: '九龍塘／黃大仙', region: '九龍', lat: 22.339, lng: 114.189 },
  { name: '九龍灣／觀塘', region: '九龍', lat: 22.3155, lng: 114.221 },
  { name: '藍田／油塘', region: '九龍', lat: 22.3025, lng: 114.236 },

  // 新界
  { name: '沙田第一城', region: '新界', lat: 22.3884, lng: 114.2018 },
  { name: '沙田市中心', region: '新界', lat: 22.3819, lng: 114.1879 },
  { name: '大圍', region: '新界', lat: 22.373, lng: 114.1785 },
  { name: '馬鞍山', region: '新界', lat: 22.4245, lng: 114.2325 },
  { name: '大埔', region: '新界', lat: 22.4508, lng: 114.1688 },
  { name: '粉嶺／上水', region: '新界', lat: 22.498, lng: 114.136 },
  { name: '香園圍／蓮塘口岸', region: '新界', lat: 22.5521, lng: 114.1538 },
  { name: '荃灣', region: '新界', lat: 22.3705, lng: 114.114 },
  { name: '葵芳／葵涌', region: '新界', lat: 22.3571, lng: 114.1288 },
  { name: '青衣', region: '新界', lat: 22.354, lng: 114.104 },
  { name: '屯門', region: '新界', lat: 22.391, lng: 113.976 },
  { name: '元朗／天水圍', region: '新界', lat: 22.445, lng: 114.022 },
  { name: '將軍澳', region: '新界', lat: 22.312, lng: 114.262 },
  { name: '西貢', region: '新界', lat: 22.382, lng: 114.273 },

  // 大嶼山
  { name: '香港國際機場', region: '大嶼山', lat: 22.3138, lng: 113.9375 },
  { name: '東涌', region: '大嶼山', lat: 22.289, lng: 113.941 },
  { name: '大澳', region: '大嶼山', lat: 22.2545, lng: 113.862 },
  { name: '梅窩／大嶼山南', region: '大嶼山', lat: 22.264, lng: 113.998 },
  { name: '迪士尼／欣澳', region: '大嶼山', lat: 22.323, lng: 114.041 },
]

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c)
}

export function formatDistance(meters: number): string {
  if (meters < 50) return '< 50m'
  if (meters < 1000) return `${Math.round(meters / 10) * 10}m`
  if (meters < 10000) return `${(meters / 1000).toFixed(1)}km`
  return `${Math.round(meters / 1000)}km`
}

export function classifyHongKongLocation(
  lat: number,
  lng: number,
): {
  region: DepartureRegion
  district: string
  isOutsideHk: boolean
} {
  let closest = HK_LANDMARKS[0]
  let minDist = Number.POSITIVE_INFINITY

  for (const lm of HK_LANDMARKS) {
    const d = haversineDistanceMeters(lat, lng, lm.lat, lm.lng)
    if (d < minDist) {
      minDist = d
      closest = lm
    }
  }

  return {
    region: closest.region,
    district: closest.name,
    isOutsideHk: minDist > 35000,
  }
}

export function getNearbySuggestions(
  locations: LocationConfig[],
  userLat: number,
  userLng: number,
  maxCount = 3,
): NearbySuggestion[] {
  const withDistance: NearbySuggestion[] = []
  for (const loc of locations) {
    if (typeof loc.lat !== 'number' || typeof loc.lng !== 'number') continue
    const distanceMeters = haversineDistanceMeters(userLat, userLng, loc.lat, loc.lng)
    withDistance.push({
      location: loc,
      distanceMeters,
      distanceText: formatDistance(distanceMeters),
    })
  }
  withDistance.sort((a, b) => a.distanceMeters - b.distanceMeters)
  return withDistance.slice(0, maxCount)
}

/**
 * Estimate walking time (1.25x urban footpath detour at ~75m/min brisk walk) +
 * user-configured door-to-stop buffer time (1-8 min).
 * - If GPS is located within 2km: total = gpsWalkMinutes + bufferMinutes
 * - If GPS is unavailable (e.g. indoors): total = bufferMinutes
 * - If GPS is located > 2km away: return null (stop is not nearby)
 */
export function evaluateSingleArrivalCatch(
  minutes: number,
  totalMinutes: number,
): { status: import('../types/dashboard').SingleArrivalCatchStatus; shortLabel: string } {
  const margin = minutes - totalMinutes
  if (margin >= 2) {
    return { status: 'comfortable', shortLabel: '可趕上' }
  }
  if (margin >= 0) {
    return { status: 'hurry', shortLabel: '要快步' }
  }
  return { status: 'miss', shortLabel: '趕不及' }
}

export function evaluateCatchability(
  distanceMeters: number | null,
  arrivals: Array<{ minutes: number | null }>,
  bufferMinutes = 2,
): import('../types/dashboard').CatchAssessment | null {
  if (distanceMeters !== null && distanceMeters > 2000) return null

  const validMinutes = arrivals
    .map((a) => a.minutes)
    .filter((m): m is number => m !== null)
  if (validMinutes.length === 0) return null

  const safeBuffer = Math.min(10, Math.max(1, Math.round(bufferMinutes)))
  const hasGps = distanceMeters !== null
  const gpsWalkMinutes = hasGps
    ? distanceMeters <= 25
      ? 0
      : Math.max(1, Math.ceil((distanceMeters * 1.25) / 75))
    : null
  const totalMinutes = (gpsWalkMinutes ?? 0) + safeBuffer
  const distanceText = hasGps ? formatDistance(distanceMeters) : null
  const mode = hasGps ? 'gps_plus_buffer' : 'buffer_only'

  const perArrival: import('../types/dashboard').ArrivalCatchInfo[] = validMinutes.map(
    (minutes, index) => ({
      index,
      minutes,
      ...evaluateSingleArrivalCatch(minutes, totalMinutes),
    }),
  )

  const first = perArrival[0]
  if (first.status === 'comfortable') {
    return {
      status: 'comfortable',
      mode,
      gpsWalkMinutes,
      bufferMinutes: safeBuffer,
      totalMinutes,
      distanceText,
      label: '趕得上下一班',
      perArrival,
    }
  }
  if (first.status === 'hurry') {
    return {
      status: 'hurry',
      mode,
      gpsWalkMinutes,
      bufferMinutes: safeBuffer,
      totalMinutes,
      distanceText,
      label: '要快步趕下一班',
      perArrival,
    }
  }

  const nextCatchable = perArrival.slice(1).find((a) => a.status !== 'miss')
  if (nextCatchable) {
    const ordinal =
      nextCatchable.index === 1
        ? '第二班'
        : nextCatchable.index === 2
          ? '第三班'
          : `第 ${nextCatchable.index + 1} 班`
    return {
      status: 'miss_next_ok',
      mode,
      gpsWalkMinutes,
      bufferMinutes: safeBuffer,
      totalMinutes,
      distanceText,
      label:
        nextCatchable.status === 'hurry'
          ? `趕不及下一班，可快步趕${ordinal}（${nextCatchable.minutes} 分鐘）`
          : `趕不及下一班，可搭${ordinal}（${nextCatchable.minutes} 分鐘）`,
      perArrival,
    }
  }

  return {
    status: 'miss',
    mode,
    gpsWalkMinutes,
    bufferMinutes: safeBuffer,
    totalMinutes,
    distanceText,
    label: '較難趕上近期班次',
    perArrival,
  }
}

interface HkoStationCoord {
  name: string
  lat: number
  lng: number
}

// Official Hong Kong Observatory rhrread temperature stations
const HKO_STATIONS: HkoStationCoord[] = [
  { name: '沙田', lat: 22.4025, lng: 114.21 },
  { name: '香港天文台', lat: 22.3019, lng: 114.1742 },
  { name: '京士柏', lat: 22.3119, lng: 114.1728 },
  { name: '香港公園', lat: 22.2783, lng: 114.1622 },
  { name: '跑馬地', lat: 22.2706, lng: 114.1836 },
  { name: '筲箕灣', lat: 22.2817, lng: 114.2361 },
  { name: '黃竹坑', lat: 22.2478, lng: 114.1736 },
  { name: '赤柱', lat: 22.2142, lng: 114.2186 },
  { name: '深水埗', lat: 22.3358, lng: 114.1369 },
  { name: '觀塘', lat: 22.3186, lng: 114.2247 },
  { name: '九龍城', lat: 22.335, lng: 114.1847 },
  { name: '黃大仙', lat: 22.3394, lng: 114.2053 },
  { name: '啟德跑道公園', lat: 22.3097, lng: 114.2169 },
  { name: '大埔', lat: 22.4461, lng: 114.1789 },
  { name: '大美督', lat: 22.4753, lng: 114.2375 },
  { name: '荃灣城門谷', lat: 22.3756, lng: 114.1267 },
  { name: '荃灣可觀', lat: 22.3836, lng: 114.1078 },
  { name: '青衣', lat: 22.3442, lng: 114.11 },
  { name: '將軍澳', lat: 22.3158, lng: 114.2556 },
  { name: '西貢', lat: 22.3756, lng: 114.2744 },
  { name: '屯門', lat: 22.3858, lng: 113.9642 },
  { name: '元朗公園', lat: 22.4408, lng: 114.0183 },
  { name: '流浮山', lat: 22.4689, lng: 113.9836 },
  { name: '石崗', lat: 22.4361, lng: 114.0847 },
  { name: '打鼓嶺', lat: 22.5286, lng: 114.1567 },
  { name: '赤鱲角', lat: 22.3094, lng: 113.9219 },
]

export const HKO_STATION_NAMES: string[] = HKO_STATIONS.map((s) => s.name)

export function findNearestHkoStation(lat: number, lng: number): string {
  let closest = HKO_STATIONS[0]
  let minDist = Number.POSITIVE_INFINITY
  for (const st of HKO_STATIONS) {
    const d = haversineDistanceMeters(lat, lng, st.lat, st.lng)
    if (d < minDist) {
      minDist = d
      closest = st
    }
  }
  return closest.name
}

export function getHkoStationCoords(stationName: string): { lat: number; lng: number } {
  const matched = HKO_STATIONS.find((s) => s.name === stationName) ?? HKO_STATIONS[0]
  return { lat: matched.lat, lng: matched.lng }
}
