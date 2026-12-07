import type { BusRouteConfig, RouteStopOption } from '../types/dashboard'
import { haversineDistanceMeters } from '../utils/location'

interface RawRouteStopNode {
  seq: number
  stopId: string
  stopName: string
  lat: number
  lng: number
}

interface CachedRouteStops {
  savedAt: number
  stops: RawRouteStopNode[]
}

const ROUTE_STOPS_CACHE_PREFIX = 'daily_dashboard_route_stops_v1_'
const ROUTE_STOPS_TTL_MS = 24 * 60 * 60 * 1000
const NEAREST_RADIUS_METERS = 1500

const memoryRouteStops = new Map<string, RawRouteStopNode[]>()
const memoryStopDetail = new Map<string, { name: string; lat: number; lng: number }>()

function getRouteCacheKey(route: BusRouteConfig): string {
  if (route.company === 'NLB') {
    return `NLB_${route.nlbRouteId ?? route.route}`
  }
  if (route.company === 'KMB') {
    return `KMB_${route.route}_${route.direction}_${route.serviceType ?? 1}`
  }
  return `CTB_${route.route}_${route.direction}`
}

function loadRouteStopsFromStorage(key: string): RawRouteStopNode[] | null {
  try {
    const raw = localStorage.getItem(ROUTE_STOPS_CACHE_PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedRouteStops
    if (!parsed?.stops || typeof parsed.savedAt !== 'number') return null
    if (Date.now() - parsed.savedAt > ROUTE_STOPS_TTL_MS) return null
    return parsed.stops
  } catch {
    return null
  }
}

function saveRouteStopsToStorage(key: string, stops: RawRouteStopNode[]): void {
  try {
    const payload: CachedRouteStops = { savedAt: Date.now(), stops }
    localStorage.setItem(ROUTE_STOPS_CACHE_PREFIX + key, JSON.stringify(payload))
  } catch {
    // ignore storage quota errors
  }
}

async function fetchStopDetail(
  company: 'KMB' | 'CTB',
  stopId: string,
  signal?: AbortSignal,
): Promise<{ name: string; lat: number; lng: number } | null> {
  const cacheKey = `${company}_${stopId}`
  const cached = memoryStopDetail.get(cacheKey)
  if (cached) return cached

  const url =
    company === 'KMB'
      ? `https://data.etabus.gov.hk/v1/transport/kmb/stop/${encodeURIComponent(stopId)}`
      : `https://rt.data.gov.hk/v2/transport/citybus/stop/${encodeURIComponent(stopId)}`

  try {
    const res = await fetch(url, { signal })
    if (!res.ok) return null
    const json = (await res.json()) as {
      data?: { name_tc?: string; lat?: string | number; long?: string | number }
    }
    const d = json.data
    if (!d) return null
    const lat = Number(d.lat)
    const lng = Number(d.long)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
    const detail = { name: d.name_tc ?? stopId, lat, lng }
    memoryStopDetail.set(cacheKey, detail)
    return detail
  } catch {
    return null
  }
}

export async function fetchOrderedRouteStops(
  route: BusRouteConfig,
  signal?: AbortSignal,
): Promise<RawRouteStopNode[]> {
  const key = getRouteCacheKey(route)
  const mem = memoryRouteStops.get(key)
  if (mem) return mem

  const stored = loadRouteStopsFromStorage(key)
  if (stored && stored.length > 0) {
    memoryRouteStops.set(key, stored)
    return stored
  }

  try {
    if (route.company === 'NLB') {
      const rid = route.nlbRouteId ?? route.route
      const res = await fetch(
        `https://rt.data.gov.hk/v2/transport/nlb/stop.php?action=list&routeId=${encodeURIComponent(rid)}`,
        { signal },
      )
      if (!res.ok) return []
      const json = (await res.json()) as {
        stops?: Array<{
          stopId?: string | number
          stopName_c?: string
          latitude?: string | number
          longitude?: string | number
        }>
      }
      const nodes: RawRouteStopNode[] = []
      ;(json.stops ?? []).forEach((s, idx) => {
        const lat = Number(s.latitude)
        const lng = Number(s.longitude)
        if (s.stopId !== undefined && Number.isFinite(lat) && Number.isFinite(lng)) {
          nodes.push({
            seq: idx + 1,
            stopId: String(s.stopId),
            stopName: s.stopName_c ?? String(s.stopId),
            lat,
            lng,
          })
        }
      })
      if (nodes.length > 0) {
        memoryRouteStops.set(key, nodes)
        saveRouteStopsToStorage(key, nodes)
      }
      return nodes
    }

    const dirWord = route.direction === 'O' ? 'outbound' : 'inbound'
    const routeStopUrl =
      route.company === 'KMB'
        ? `https://data.etabus.gov.hk/v1/transport/kmb/route-stop/${encodeURIComponent(
            route.route,
          )}/${dirWord}/${route.serviceType ?? 1}`
        : `https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/${encodeURIComponent(
            route.route,
          )}/${dirWord}`

    const res = await fetch(routeStopUrl, { signal })
    if (!res.ok) return []
    const json = (await res.json()) as {
      data?: Array<{ seq?: string | number; stop?: string }>
    }
    const rawList = (json.data ?? [])
      .filter((item): item is { seq: string | number; stop: string } => Boolean(item.stop))
      .sort((a, b) => Number(a.seq) - Number(b.seq))

    if (rawList.length === 0) return []

    const company = route.company
    const details = await Promise.all(
      rawList.map((item) => fetchStopDetail(company, item.stop, signal)),
    )

    const nodes: RawRouteStopNode[] = []
    rawList.forEach((item, idx) => {
      const detail = details[idx]
      if (!detail) return
      nodes.push({
        seq: Number(item.seq) || idx + 1,
        stopId: item.stop,
        stopName: detail.name,
        lat: detail.lat,
        lng: detail.lng,
      })
    })

    if (nodes.length > 0) {
      memoryRouteStops.set(key, nodes)
      saveRouteStopsToStorage(key, nodes)
    }
    return nodes
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err
    }
    return []
  }
}

/**
 * Filter out drop-off terminus and stops at/after the user's intended destination
 * (e.g. if locationName is "旺角,尖沙咀>沙田第一城", don't suggest boarding stops
 * at or after 沙田第一城).
 */
function filterValidBoardingStops(
  stops: RawRouteStopNode[],
  defaultStopId: string,
  locationName: string,
): RawRouteStopNode[] {
  if (stops.length <= 1) return stops

  // Always exclude the final terminus stop (drop-off only)
  const withoutTerminus = stops.slice(0, -1)

  const arrowIdx = locationName.lastIndexOf('>')
  if (arrowIdx === -1) return withoutTerminus

  const destKeywordRaw = locationName.slice(arrowIdx + 1).trim()
  if (!destKeywordRaw) return withoutTerminus

  const defaultIdx = withoutTerminus.findIndex((s) => s.stopId === defaultStopId)
  const searchStart = defaultIdx >= 0 ? defaultIdx + 1 : 1

  // Map common destination keywords to stop-name patterns
  const patterns: string[] = []
  if (destKeywordRaw.includes('沙田第一城')) {
    patterns.push('沙田第一城', '置富第一城', '第一城站', '第一城寶城街')
  } else if (destKeywordRaw.includes('沙田站')) {
    patterns.push('沙田站', '沙田市中心')
  } else if (destKeywordRaw.includes('大老山隧道')) {
    patterns.push('大老山隧道')
  } else if (destKeywordRaw.includes('城門隧道')) {
    patterns.push('城門隧道')
  } else if (destKeywordRaw.includes('葵芳')) {
    patterns.push('葵芳')
  } else if (destKeywordRaw.includes('荃灣')) {
    patterns.push('荃灣西站', '荃灣')
  } else if (destKeywordRaw.includes('機場')) {
    patterns.push('機場地面運輸中心', '一號客運大樓')
  } else if (destKeywordRaw.includes('蓮塘口岸') || destKeywordRaw.includes('香園圍')) {
    patterns.push('香園圍口岸')
  } else if (destKeywordRaw.includes('北角')) {
    patterns.push('港運城', '電照街', '北角')
  } else if (destKeywordRaw.includes('東涌')) {
    patterns.push('東涌站')
  } else if (destKeywordRaw.includes('大澳')) {
    patterns.push('大澳')
  }

  if (patterns.length === 0) return withoutTerminus

  for (let i = searchStart; i < withoutTerminus.length; i++) {
    const name = withoutTerminus[i].stopName
    if (patterns.some((p) => name.includes(p))) {
      return withoutTerminus.slice(0, i)
    }
  }

  return withoutTerminus
}

export async function findNearbyStopsOnRoute(
  route: BusRouteConfig,
  locationName: string,
  userLat: number,
  userLng: number,
  signal?: AbortSignal,
): Promise<RouteStopOption[]> {
  const allStops = await fetchOrderedRouteStops(route, signal)
  if (allStops.length === 0) return []

  const boardingStops = filterValidBoardingStops(allStops, route.stopId, locationName)

  const withinRadius: RouteStopOption[] = []
  for (const s of boardingStops) {
    const distanceMeters = haversineDistanceMeters(userLat, userLng, s.lat, s.lng)
    if (distanceMeters <= NEAREST_RADIUS_METERS) {
      withinRadius.push({
        seq: s.seq,
        stopId: s.stopId,
        stopName: s.stopName,
        lat: s.lat,
        lng: s.lng,
        distanceMeters,
      })
    }
  }

  withinRadius.sort((a, b) => a.distanceMeters - b.distanceMeters)
  return withinRadius.slice(0, 3)
}
